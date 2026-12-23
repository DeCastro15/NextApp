// Next · checklist de servos e jornada
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ══════════════════════════════════════════════════
//  CHECKLIST DE SERVOS
// ══════════════════════════════════════════════════

const CL_KEY = 'next_checklist';

function getChecklist() {
  return getAll(CL_KEY, []);
}

function getTodayEventId() {
  const today = new Date().setHours(0, 0, 0, 0);
  return getEvents().find(e => !e.isCellEvent && parseEventDate(e) === today)?.id || 'culto_geral';
}

function renderChecklist() {
  const container = document.getElementById('checklistItems');
  const emptyEl   = document.getElementById('checklistEmpty');
  const adminForm  = document.getElementById('checklistAdminForm');
  if (!container) return;

  if (adminForm) adminForm.style.display = canManage() ? 'block' : 'none';

  const eventId = getTodayEventId();
  const items   = getChecklist().filter(i => i.eventId === eventId);

  if (!items.length) {
    container.innerHTML = '';
    if (emptyEl) emptyEl.style.display = 'block';
    return;
  }

  if (emptyEl) emptyEl.style.display = 'none';

  const total = items.length;
  const done  = items.filter(i => i.completedBy && Object.keys(i.completedBy).length > 0).length;

  container.innerHTML = `
    <!-- Barra de progresso -->
    <div style="margin-bottom:4px;">
      <div style="
        display:flex; justify-content:space-between; align-items:center;
        margin-bottom:6px;">
        <span style="font-size:0.80rem; font-weight:700; color:var(--muted);">
          Progresso do culto
        </span>
        <span style="font-size:0.80rem; font-weight:800; color:var(--blue);">
          ${done}/${total}
        </span>
      </div>
      <div class="progress-bar">
        <span style="width:${Math.round((done/total)*100)}%;
                     background:${done===total ? 'var(--green)' : 'var(--blue)'};
                     transition:width 400ms ease;">
        </span>
      </div>
    </div>

    ${items.map(item => {
      const isDone    = item.completedBy && Object.keys(item.completedBy).length > 0;
      const iDidIt    = item.completedBy?.[currentUser.id];
      const doerNames = Object.values(item.completedBy || {}).join(', ');

      return `
        <div style="
          display:flex; align-items:center; gap:12px;
          padding:12px 14px; border:1.5px solid ${isDone ? 'rgba(16,185,129,0.35)' : 'var(--line)'};
          border-radius:10px; background:${isDone ? 'rgba(16,185,129,0.05)' : 'var(--surface)'};
          transition:all 200ms;">

          <button type="button" data-cl-toggle="${item.id}" style="
            width:26px; height:26px; flex-shrink:0; border-radius:50%;
            border:2px solid ${isDone ? '#10b981' : 'var(--line)'};
            background:${isDone ? '#10b981' : 'transparent'};
            color:#fff; font-size:0.8rem; cursor:pointer;
            display:grid; place-items:center;
            transition:all 200ms;">
            ${isDone ? '✓' : ''}
          </button>

          <div style="flex:1; min-width:0;">
            <p style="
              margin:0; font-size:0.90rem; font-weight:${isDone ? '600' : '700'};
              color:${isDone ? 'var(--muted)' : 'var(--ink)'};
              text-decoration:${isDone ? 'line-through' : 'none'};">
              ${escapeHtml(item.task)}
            </p>
            ${isDone ? `
              <span style="font-size:0.74rem; color:var(--green); font-weight:700;">
                ✓ ${escapeHtml(doerNames)}
              </span>` : ''}
          </div>

          ${canManage() ? `
            <button type="button" data-cl-delete="${item.id}" style="
              background:none; border:none; cursor:pointer;
              color:var(--muted); font-size:1rem; padding:2px 4px;">
              ×
            </button>` : ''}
        </div>
      `;
    }).join('')}
  `;

  // Marcar como feito
  container.querySelectorAll('[data-cl-toggle]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id    = btn.dataset.clToggle;
      const items = getChecklist();
      const item  = items.find(i => i.id === id);
      if (!item) return;

      if (item.completedBy?.[currentUser.id]) {
        delete item.completedBy[currentUser.id];
      } else {
        item.completedBy = {
          ...(item.completedBy || {}),
          [currentUser.id]: currentUser.name.split(' ')[0],
        };
      }
      dbApi?.save(CL_KEY, item);
      renderChecklist();
    });
  });

  // Remover (líderes)
  container.querySelectorAll('[data-cl-delete]').forEach(btn => {
    btn.addEventListener('click', () => {
      dbApi?.remove(CL_KEY, btn.dataset.clDelete);
      renderChecklist();
    });
  });
}

function bindChecklistEvents() {
  document.getElementById('checklistAddBtn')?.addEventListener('click', () => {
    const input = document.getElementById('checklistTaskInput');
    const task  = input?.value.trim();
    if (!task) return;

    dbApi?.save(CL_KEY, {
      id:          `cl_${Date.now()}`,
      eventId:     getTodayEventId(),
      task,
      completedBy: {},
      createdAt:   Date.now(),
    });

    input.value = '';
    renderChecklist();
  });

  document.getElementById('checklistTaskInput')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      document.getElementById('checklistAddBtn')?.click();
    }
  });
}

function bindExportScala() {
  document.getElementById('escalaGeralContainer')?.addEventListener('click', async event => {
    const button = event.target.closest('[data-export-culto]');
    if (!button) return;
    const target = button.closest('article').querySelector('.escala-table-wrapper');
    if (!target || typeof html2canvas === 'undefined') {
      toast('html2canvas não carregado ainda. Tente novamente.', 'warn');
      return;
    }
    toast('Gerando imagem da escala...', 'info', 2000);
    try {
      const canvas = await html2canvas(target, { scale: 2, backgroundColor: '#fff' });
      const link = document.createElement('a');
      link.download = `servos-geral-${slug(button.dataset.exportCulto)}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      toast('Escala salva com sucesso! ✓', 'success');
    } catch {
      toast('Erro ao gerar imagem. Tente novamente.', 'error');
    }
  });
}

// ══════════════════════════════════════════════════
//  JORNADA DA VIDA — achievements
// ══════════════════════════════════════════════════

const JOURNEY_STEPS = [
  {
    id: 'descubra',
    name: 'Descubra',
    level: 'Nível 1',
    desc: 'Para quem ainda não se batizou e quer dar esse passo de fé.',
    icon: '💧',
    emoji: '🔵',
    color: '#2f73f8',
    badgeLabel: 'Batismo',
  },
  {
    id: 'avance',
    name: 'Avance',
    level: 'Nível 2',
    desc: 'Um panorama bíblico para entender a palavra de forma clara e prática.',
    icon: '📖',
    emoji: '🟢',
    color: '#10b981',
    badgeLabel: 'Palavra',
  },
  {
    id: 'fundamentos',
    name: 'Fundamentos da Fé',
    level: 'Nível 3',
    desc: 'Aprenda os pilares que norteiam a Fonte e fortalecem a caminhada cristã.',
    icon: '🏛️',
    emoji: '🟡',
    color: '#d97706',
    badgeLabel: 'Fundamentos',
  },
  {
    id: 'ide',
    name: 'Escola de Líderes',
    level: 'Opcional',
    desc: 'Preparada para formar líderes de célula e formadores de discípulos. Este passo é opcional.',
    icon: '🐟',
    emoji: '🔴',
    color: '#dc2626',
    badgeLabel: 'Liderança',
    optional: true,
  },
];

const JOURNEY_KEY = `next_journey:${currentUser?.id}`;
const JOURNEY_REQUESTS_KEY = 'next_journey_requests';

function getJourneyData(userId) {
  const uid = userId || currentUser?.id;
  let data = {};
  try { data = JSON.parse(localStorage.getItem(`next_journey:${uid}`)) || {}; }
  catch { data = {}; }

  const user = uid === currentUser?.id ? currentUser : getUsers().find((item) => item.id === uid);
  if (user?.journey && typeof user.journey === "object") {
    data = { ...user.journey, ...data };
  }

  const approvedRequests = (dbApi?.getAll(JOURNEY_REQUESTS_KEY) || [])
    .filter((request) => request.userId === uid && request.status === "approved");

  approvedRequests.forEach((request) => {
    data[request.stepId] = data[request.stepId] || {
      unlockedAt: request.approvedAt || request.createdAt || Date.now(),
      approvedBy: request.approvedBy || "Liderança",
    };
  });

  return data;
}

/** Retorna o pedido de um jovem para um determinado passo */
function getJourneyRequest(userId, stepId) {
  const all = dbApi?.getAll(JOURNEY_REQUESTS_KEY) || [];
  // Um pedido recusado continua no histórico: vale o mais recente.
  return all.filter(r => r.userId === userId && r.stepId === stepId)
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0] || null;
}

/** Jovem envia comprovante — cria pedido de aprovação */
function submitJourneyRequest(stepId, photoDataUrl) {
  const step = JOURNEY_STEPS.find(s => s.id === stepId);
  if (!step) return;
  if (!photoDataUrl) {
    toast('Anexe uma foto do comprovante antes de enviar.', 'error');
    return;
  }

  const req = {
    id: `jreq_${Date.now()}`,
    userId:    currentUser.id,
    userName:  currentUser.name,
    userRole:  currentUser.role,
    stepId,
    stepName:  step.name,
    photo:     photoDataUrl || null,
    status:    'pending',
    createdAt: Date.now(),
  };

  saveItem(JOURNEY_REQUESTS_KEY, req);
  renderJourney();
  toast('Comprovante enviado! Aguarde a aprovação da liderança. 📨', 'success', 4500);
}

/** Líder aprova um pedido */
function approveJourneyRequest(requestId) {
  if (!canManage()) return;
  const all = dbApi?.getAll(JOURNEY_REQUESTS_KEY) || [];
  const req = all.find(r => r.id === requestId);
  if (!req) return;

  saveItem(JOURNEY_REQUESTS_KEY, { ...req, status: 'approved', approvedAt: Date.now(), approvedBy: currentUser.name });

  const journeyKey = `next_journey:${req.userId}`;
  let data = {};
  try { data = JSON.parse(localStorage.getItem(journeyKey)) || {}; } catch {}
  data[req.stepId] = { unlockedAt: Date.now(), approvedBy: currentUser.name };
  localStorage.setItem(journeyKey, JSON.stringify(data));

  const users = dbApi?.getAll('next_users') || [];
  const youngling = users.find(u => u.id === req.userId);

  if (youngling) {
    saveItem('next_users', {
      ...youngling,
      journey: data,
      hasServo: hasTeam(youngling),
      servoType: youngling.servoType || [],
    });
  }

  // A jornada libera a inscrição. O vínculo depende da aprovação pela equipe.
  setupPermissions();
  renderJourneyApprovalList();
  toast(`✅ ${req.userName} — "${req.stepName}" aprovado!`, 'success', 4000);
}

/** Líder rejeita um pedido */
function rejectJourneyRequest(requestId) {
  if (!canManage()) return;
  const all = dbApi?.getAll(JOURNEY_REQUESTS_KEY) || [];
  const req = all.find(r => r.id === requestId);
  if (!req) return;
  saveItem(JOURNEY_REQUESTS_KEY, { ...req, status: 'rejected', rejectedAt: Date.now(), rejectedBy: currentUser.name });
  renderJourneyApprovalList();
  toast(`❌ Pedido de ${req.userName} rejeitado.`, 'info', 3500);
}

/** Abre modal para o jovem enviar o comprovante — escolha entre Galeria ou Câmera */
function openJourneyUploadModal(stepId) {
  const step = JOURNEY_STEPS.find(s => s.id === stepId);
  if (!step) return;
  document.getElementById('journeyUploadModal')?.remove();

  // ── Overlay ──
  const overlay = document.createElement('div');
  overlay.id = 'journeyUploadModal';
  // Inline style individual para garantir que nenhum ancestral quebre o fixed
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.top = '0';
  overlay.style.left = '0';
  overlay.style.right = '0';
  overlay.style.bottom = '0';
  overlay.style.zIndex = '999999';
  overlay.style.background = 'rgba(8,12,24,0.82)';
  overlay.style.backdropFilter = 'blur(6px)';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.padding = '20px';
  overlay.style.boxSizing = 'border-box';

  // ── Box ──
  const box = document.createElement('div');
  box.style.position = 'relative';
  box.style.background = 'var(--surface, #fff)';
  box.style.borderRadius = '20px';
  box.style.padding = '24px 22px';
  box.style.width = 'min(400px, 100%)';
  box.style.display = 'grid';
  box.style.gap = '12px';
  box.style.boxShadow = '0 40px 100px rgba(0,0,0,0.4)';
  box.style.boxSizing = 'border-box';

  // ── Close btn ──
  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Fechar');
  closeBtn.style.cssText = 'position:absolute;top:14px;right:16px;background:none;border:none;font-size:1.1rem;color:var(--muted);cursor:pointer;line-height:1;padding:4px;';
  box.appendChild(closeBtn);

  // ── Icon + title ──
  const iconEl = document.createElement('div');
  iconEl.style.cssText = `font-size:2.4rem;text-align:center;color:${step.color};margin-top:8px;`;
  iconEl.textContent = step.icon;

  const title = document.createElement('h3');
  title.style.cssText = 'margin:0;font-size:1.15rem;font-weight:800;text-align:center;color:var(--ink);';
  title.textContent = step.name;

  const desc = document.createElement('p');
  desc.style.cssText = 'margin:0;font-size:0.85rem;color:var(--muted);text-align:center;line-height:1.5;';
  desc.textContent = 'Selecione como quer enviar o comprovante de conclusão:';

  // ── Inputs ocultos ──
  const galleryInput = document.createElement('input');
  galleryInput.type = 'file';
  galleryInput.accept = 'image/*';
  galleryInput.style.display = 'none';

  const cameraInput = document.createElement('input');
  cameraInput.type = 'file';
  cameraInput.accept = 'image/*';
  cameraInput.setAttribute('capture', 'environment');
  cameraInput.style.display = 'none';

  // ── Botões de escolha ──
  const choiceRow = document.createElement('div');
  choiceRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;';

  const btnGallery = document.createElement('button');
  btnGallery.type = 'button';
  btnGallery.style.cssText = [
    'display:flex','flex-direction:column','align-items:center','gap:6px',
    'padding:18px 10px','border:2px dashed var(--line)','border-radius:14px',
    'cursor:pointer','background:var(--soft)','transition:border-color 160ms,background 160ms',
    'font-family:inherit','color:var(--ink)','font-size:0.82rem','font-weight:700'
  ].join(';');
  btnGallery.innerHTML = '<span style="font-size:1.8rem;">🖼️</span>Galeria';
  btnGallery.addEventListener('mouseenter', () => { btnGallery.style.borderColor = step.color; btnGallery.style.background = `color-mix(in srgb,${step.color} 8%,var(--soft))`; });
  btnGallery.addEventListener('mouseleave', () => { btnGallery.style.borderColor = 'var(--line)'; btnGallery.style.background = 'var(--soft)'; });

  const btnCamera = document.createElement('button');
  btnCamera.type = 'button';
  btnCamera.style.cssText = [
    'display:flex','flex-direction:column','align-items:center','gap:6px',
    'padding:18px 10px','border:2px dashed var(--line)','border-radius:14px',
    'cursor:pointer','background:var(--soft)','transition:border-color 160ms,background 160ms',
    'font-family:inherit','color:var(--ink)','font-size:0.82rem','font-weight:700'
  ].join(';');
  btnCamera.innerHTML = '<span style="font-size:1.8rem;">📷</span>Câmera';
  btnCamera.addEventListener('mouseenter', () => { btnCamera.style.borderColor = step.color; btnCamera.style.background = `color-mix(in srgb,${step.color} 8%,var(--soft))`; });
  btnCamera.addEventListener('mouseleave', () => { btnCamera.style.borderColor = 'var(--line)'; btnCamera.style.background = 'var(--soft)'; });

  btnGallery.addEventListener('click', () => galleryInput.click());
  btnCamera.addEventListener('click', () => cameraInput.click());

  choiceRow.append(btnGallery, btnCamera, galleryInput, cameraInput);

  // ── Preview ──
  const previewWrap = document.createElement('div');
  previewWrap.style.display = 'none';

  const previewImg = document.createElement('img');
  previewImg.style.cssText = 'width:100%;max-height:220px;object-fit:cover;border-radius:10px;border:2px solid var(--line);display:block;';

  const fileNameLabel = document.createElement('p');
  fileNameLabel.style.cssText = 'margin:6px 0 0;font-size:0.78rem;color:var(--muted);font-weight:600;text-align:center;';

  const removeBtn = document.createElement('button');
  removeBtn.textContent = 'Remover foto';
  removeBtn.type = 'button';
  removeBtn.style.cssText = [
    'margin-top:8px','width:100%','min-height:38px','border-radius:10px',
    'border:1.5px solid var(--line)','background:transparent',
    'color:var(--muted)','font-family:inherit','font-weight:700',
    'cursor:pointer','font-size:0.82rem'
  ].join(';');

  previewWrap.append(previewImg, fileNameLabel, removeBtn);

  // ── Submit ──
  const submitBtn = document.createElement('button');
  submitBtn.textContent = 'Enviar para a liderança 📨';
  submitBtn.type = 'button';
  submitBtn.disabled = true;
  submitBtn.style.cssText = [
    'min-height:50px','border:0','border-radius:12px',
    `background:${step.color}`,'color:#fff','font-family:inherit',
    'font-weight:900','font-size:0.95rem','cursor:pointer',
    'opacity:0.4','transition:opacity 160ms'
  ].join(';');

  box.append(iconEl, title, desc, choiceRow, previewWrap, submitBtn);
  overlay.appendChild(box);
  // Append ao <html> para escapar qualquer transform/stacking context do layout
  document.documentElement.appendChild(overlay);

  // ── Lógica de leitura de arquivo ──
  let photoData = null;

  function handleFileChange(input) {
    const file = input.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Apenas imagens são aceitas.', 'error'); return; }
    if (file.size > 8 * 1024 * 1024) { toast('A imagem deve ter menos de 8 MB.', 'error'); return; }

    // Comprime para max 900px antes de salvar em base64
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const MAX = 900;
        const scale = Math.min(1, MAX / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width  = Math.round(img.width  * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        photoData = canvas.toDataURL('image/jpeg', 0.82);
        previewImg.src = photoData;
        fileNameLabel.textContent = file.name.slice(0, 40);
        previewWrap.style.display = 'block';
        submitBtn.disabled = false;
        submitBtn.style.opacity = '1';
        // Destaca o botão escolhido
        [btnGallery, btnCamera].forEach(b => { b.style.borderColor = 'var(--line)'; b.style.background = 'var(--soft)'; });
        const chosen = input === galleryInput ? btnGallery : btnCamera;
        chosen.style.borderColor = step.color;
        chosen.style.background = `color-mix(in srgb,${step.color} 10%,var(--soft))`;
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  galleryInput.addEventListener('change', () => handleFileChange(galleryInput));
  cameraInput.addEventListener('change',  () => handleFileChange(cameraInput));

  removeBtn.addEventListener('click', () => {
    photoData = null;
    galleryInput.value = '';
    cameraInput.value  = '';
    previewWrap.style.display = 'none';
    fileNameLabel.textContent = '';
    submitBtn.disabled = true;
    submitBtn.style.opacity = '0.4';
    [btnGallery, btnCamera].forEach(b => { b.style.borderColor = 'var(--line)'; b.style.background = 'var(--soft)'; });
  });

  const close = () => {
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity 200ms ease';
    setTimeout(() => overlay.remove(), 210);
  };

  submitBtn.addEventListener('click', () => {
    if (!photoData) return;
    submitJourneyRequest(stepId, photoData);
    close();
  });
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
}

/** Abre modal de visualização do comprovante (líderes) */
function openJourneyPhotoModal(req) {
  document.getElementById('journeyPhotoViewModal')?.remove();
  const sec = typeof NextSecurity !== 'undefined' ? NextSecurity : { sanitize: s => s };

  const overlay = document.createElement('div');
  overlay.id = 'journeyPhotoViewModal';
  overlay.style.position = 'fixed';
  overlay.style.inset = '0';
  overlay.style.top = '0';
  overlay.style.left = '0';
  overlay.style.right = '0';
  overlay.style.bottom = '0';
  overlay.style.zIndex = '999999';
  overlay.style.background = 'rgba(8,12,24,0.82)';
  overlay.style.backdropFilter = 'blur(6px)';
  overlay.style.display = 'flex';
  overlay.style.alignItems = 'center';
  overlay.style.justifyContent = 'center';
  overlay.style.padding = '20px';
  overlay.style.boxSizing = 'border-box';

  const box = document.createElement('div');
  box.style.position = 'relative';
  box.style.background = 'var(--surface, #fff)';
  box.style.borderRadius = '20px';
  box.style.padding = '24px 22px';
  box.style.width = 'min(420px, 100%)';
  box.style.display = 'grid';
  box.style.gap = '12px';
  box.style.boxShadow = '0 40px 100px rgba(0,0,0,0.4)';
  box.style.maxHeight = '90vh';
  box.style.overflowY = 'auto';
  box.style.boxSizing = 'border-box';

  const closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.style.cssText = 'position:absolute;top:14px;right:16px;background:none;border:none;font-size:1.1rem;color:var(--muted);cursor:pointer;';
  
  const meta = document.createElement('p');
  meta.style.cssText = 'margin:0;font-size:0.8rem;color:var(--muted);';
  meta.innerHTML = `Comprovante de <strong>${sec.sanitize(req.userName)}</strong>`;

  const stepTitle = document.createElement('h3');
  stepTitle.style.cssText = 'margin:0;font-size:1.05rem;font-weight:800;color:var(--ink);';
  stepTitle.textContent = sec.sanitize(req.stepName);

  let mediaEl;
  if (req.photo) {
    mediaEl = document.createElement('img');
    mediaEl.src = req.photo;
    mediaEl.style.cssText = 'width:100%;max-height:340px;object-fit:contain;border-radius:10px;border:1px solid var(--line);display:block;';
  } else {
    mediaEl = document.createElement('p');
    mediaEl.style.cssText = 'color:var(--muted);text-align:center;padding:32px 0;margin:0;';
    mediaEl.textContent = 'Sem foto anexada';
  }

  const btnRow = document.createElement('div');
  btnRow.style.cssText = 'display:flex;gap:10px;margin-top:4px;';

  const approveBtn = document.createElement('button');
  approveBtn.textContent = '✓ Aprovar';
  approveBtn.style.cssText = [
    'flex:1','min-height:46px','border:0','border-radius:12px',
    'background:#10b981','color:#fff','font-family:inherit',
    'font-weight:900','cursor:pointer','font-size:0.92rem'
  ].join(';');

  const rejectBtn = document.createElement('button');
  rejectBtn.textContent = '✕ Rejeitar';
  rejectBtn.style.cssText = [
    'flex:1','min-height:46px','border-radius:12px',
    'border:1.5px solid #dc2626','background:transparent',
    'color:#dc2626','font-family:inherit','font-weight:800',
    'cursor:pointer','font-size:0.92rem'
  ].join(';');

  btnRow.append(approveBtn, rejectBtn);
  box.append(closeBtn, meta, stepTitle, mediaEl, btnRow);
  overlay.appendChild(box);
  document.documentElement.appendChild(overlay);

  const close = () => {
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity 200ms ease';
    setTimeout(() => overlay.remove(), 210);
  };

  approveBtn.addEventListener('click', () => { approveJourneyRequest(req.id); close(); });
  rejectBtn.addEventListener('click', () => {
    showConfirm(`Rejeitar comprovante de "${sec.sanitize(req.userName)}"?`, () => {
      rejectJourneyRequest(req.id); close();
    });
  });
  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
}

/** Renderiza a fila de aprovações de jornada na Gestão */
function renderJourneyApprovalList() {
  if (!canManage()) return;
  const container = document.getElementById('journeyApprovalAdminList');
  if (!container) return;
  const sec = typeof NextSecurity !== 'undefined' ? NextSecurity : { sanitize: s => s };

  const all = dbApi?.getAll(JOURNEY_REQUESTS_KEY) || [];
  const pending = all.filter(r => r.status === 'pending').sort((a, b) => b.createdAt - a.createdAt);

  if (!pending.length) {
    container.innerHTML = `<p class='safety-note'>Nenhum comprovante aguardando aprovação.</p>`;
    return;
  }

  container.innerHTML = pending.map(req => {
    const step = JOURNEY_STEPS.find(s => s.id === req.stepId);
    const stepColor = step?.color || 'var(--blue)';
    const date = new Date(req.createdAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `
      <article class="admin-list-item" style="gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
          <div>
            <strong style="font-size:1rem;">${sec.sanitize(req.userName)}</strong>
            <span style="display:block;font-size:0.8rem;color:${stepColor};font-weight:800;text-transform:uppercase;margin-top:2px;">
              ${step?.icon || ''} ${sec.sanitize(req.stepName)}
            </span>
            <span style="display:block;font-size:0.75rem;color:var(--muted);margin-top:2px;">📅 ${date}</span>
          </div>
          <span class="small-badge" style="background:rgba(251,191,36,0.12);color:#b45309;border:1px solid rgba(251,191,36,0.3);">
            Aguardando
          </span>
        </div>
        <div class="btn-row" style="margin-top:6px;">
          <button class="primary-button compact btn-view-journey-proof" data-req-id="${req.id}" type="button">
            👁 Ver comprovante
          </button>
        </div>
      </article>
    `;
  }).join('');

  container.querySelectorAll('.btn-view-journey-proof').forEach(btn => {
    btn.addEventListener('click', () => {
      const all2 = dbApi?.getAll(JOURNEY_REQUESTS_KEY) || [];
      const req2 = all2.find(r => r.id === btn.dataset.reqId);
      if (req2) openJourneyPhotoModal(req2);
    });
  });
}

function saveJourneyStep(stepId) {
  if (!canManage()) return;
  // Líderes podem aprovar diretamente do perfil do jovem
  const data = getJourneyData();
  data[stepId] = { unlockedAt: Date.now(), approvedBy: currentUser.name };
  localStorage.setItem(JOURNEY_KEY, JSON.stringify(data));
  const user = authApi?.currentUser?.();
  if (user) authApi?.updateSession?.({ journey: data });
  renderJourney();
  toast(`Conquista desbloqueada: ${JOURNEY_STEPS.find(s => s.id === stepId)?.name}! 🎉`, 'success', 4000);
}

function renderJourney() {
  const track = document.getElementById('journeyTrack');
  const progressEl = document.getElementById('journeyProgress');
  if (!track) return;

  const data = getJourneyData();
  const unlocked = Object.keys(data).length;
  const servirUnlocked = ['descubra','avance','fundamentos'].every(id => Boolean(data[id]));

  if (progressEl) progressEl.textContent = `${unlocked} / ${JOURNEY_STEPS.length}`;

  // Mostra/esconde banner de desbloqueio da aba Servir
  const bannerEl = document.getElementById('journeyServingBanner');
  if (bannerEl) bannerEl.style.display = servirUnlocked ? 'flex' : 'none';

  track.innerHTML = JOURNEY_STEPS.map((step, idx) => {
    const isDone     = Boolean(data[step.id]);
    const myRequest  = getJourneyRequest(currentUser.id, step.id);
    const isPending  = myRequest && myRequest.status === 'pending';
    const isRejected = myRequest && myRequest.status === 'rejected';
    const date = isDone
      ? new Date(data[step.id].unlockedAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })
      : null;

    const medalHtml = isDone
      ? `<div class="journey-medal unlocked" style="--journey-color:${step.color};">
           <span class="journey-medal-icon">${step.icon}</span>
           <span class="journey-medal-check">✓</span>
         </div>`
      : `<div class="journey-medal ${isPending ? 'pending' : isRejected ? 'rejected' : ''} locked" style="--journey-color:${step.color};">
           <span class="journey-medal-num">${isPending ? '⏳' : isRejected ? '✕' : (idx + 1)}</span>
         </div>`;

    const levelTag = `<span class="journey-level-tag" style="background:${isDone ? step.color : step.optional ? 'rgba(220,38,38,0.1)' : 'var(--line)'}; color:${isDone ? '#fff' : step.optional ? '#dc2626' : 'var(--muted)'};">${step.level}</span>`;

    const optionalNote = step.optional && !isDone
      ? `<span style="display:block;font-size:0.75rem;color:var(--muted);margin-top:4px;font-style:italic;">Este passo é opcional — a aba Servir não depende dele.</span>`
      : '';

    let actionHtml;
    if (isDone) {
      actionHtml = `<div class="journey-trophy" style="color:${step.color};">🏆</div>`;
    } else if (canManage()) {
      actionHtml = `<button class="journey-unlock-btn" type="button"
          data-journey-unlock="${step.id}" style="--journey-color:${step.color};">
          Confirmar
        </button>`;
    } else if (isPending) {
      actionHtml = `<div class="journey-pending-badge">⏳ Aguardando</div>`;
    } else if (isRejected) {
      actionHtml = `<button class="journey-unlock-btn" type="button"
          data-journey-submit="${step.id}"
          style="--journey-color:#dc2626;border-color:#dc2626;color:#dc2626;">
          Reenviar
        </button>`;
    } else {
      actionHtml = `<button class="journey-unlock-btn" type="button"
          data-journey-submit="${step.id}" style="--journey-color:${step.color};">
          Já conclui
        </button>`;
    }

    const rejectedNote = isRejected
      ? `<span style="display:block;font-size:0.75rem;color:#dc2626;margin-top:4px;font-weight:700;">❌ Comprovante rejeitado — envie novamente</span>`
      : '';

    return `
      <div class="journey-step ${isDone ? 'unlocked' : ''} ${isPending ? 'step-pending' : ''} ${isRejected ? 'step-rejected' : ''}"
           style="--journey-color:${step.color};">
        ${medalHtml}
        <div class="journey-info">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:2px;">
            <strong>${step.name}</strong>
            ${levelTag}
            ${step.id === 'ide' ? `<span style="font-size:0.70rem;font-weight:800;background:rgba(107,114,128,0.12);color:var(--muted);border:1px solid var(--line);border-radius:20px;padding:2px 8px;">Opcional</span>` : ''}
          </div>
          <p>${isDone
            ? `<span style="color:${step.color};font-weight:700;">✓ Conquista desbloqueada</span> · ${date}`
            : step.desc}</p>
          ${step.id === 'ide' && !isDone ? `<span style="display:block;font-size:0.75rem;color:var(--muted);margin-top:2px;">⭐ Complementar — não obrigatório para servir</span>` : ''}
          ${isDone ? `<span class="journey-badge-label" style="background:color-mix(in srgb,${step.color} 12%,transparent);color:${step.color};">${step.emoji} ${step.badgeLabel}</span>` : ''}
          ${rejectedNote}
        </div>
        ${actionHtml}
      </div>
    `;
  }).join('');

  const steps = track.querySelectorAll('.journey-step');
  steps.forEach((el, i) => { if (i < steps.length - 1) el.style.marginBottom = '0'; });

  // Banner de desbloqueio da aba Servir
  let servirBanner = document.getElementById('journeyServirBanner');
  if (!servirBanner) {
    servirBanner = document.createElement('div');
    servirBanner.id = 'journeyServirBanner';
    track.insertAdjacentElement('afterend', servirBanner);
  }
  if (servirUnlocked && currentUser.role === 'jovem') {
    servirBanner.innerHTML = `
      <div style="margin-top:16px;padding:14px 16px;border-radius:12px;
          background:linear-gradient(135deg,rgba(16,185,129,0.12),transparent);
          border:1.5px solid rgba(16,185,129,0.35);display:flex;align-items:center;gap:12px;">
        <span style="font-size:1.6rem;">🎉</span>
        <div>
          <p style="margin:0;font-size:0.88rem;font-weight:800;color:#065f46;">Aba <strong>Quero Servir</strong> desbloqueada!</p>
          <p style="margin:2px 0 0;font-size:0.78rem;color:#047857;">Você completou os 3 passos obrigatórios. Explore a aba no menu!</p>
        </div>
      </div>
    `;
  } else {
    servirBanner.innerHTML = '';
  }

  track.querySelectorAll('[data-journey-submit]').forEach(btn => {
    btn.addEventListener('click', () => openJourneyUploadModal(btn.dataset.journeySubmit));
  });

  track.querySelectorAll('[data-journey-unlock]').forEach(btn => {
    btn.addEventListener('click', () => {
      showConfirm(
        `Confirmar conquista "${JOURNEY_STEPS.find(s => s.id === btn.dataset.journeyUnlock)?.name}" para ${currentUser.name}?`,
        () => saveJourneyStep(btn.dataset.journeyUnlock)
      );
    });
  });
}
function renderPerfil() {
  const card = document.getElementById('perfilCard');
  if (!card) return;

  const profile = getProfileFromStorage();
  const avatar  = card.querySelector('.avatar-large');
  const nameEl  = document.getElementById('perfilName');
  const metaEl  = document.getElementById('perfilMeta');

  if (avatar) {
    const photo = getEffectivePhoto(profile);
    if (photo) {
      avatar.style.backgroundImage = `url("${photo}")`;
      avatar.style.backgroundSize  = 'cover';
      avatar.style.backgroundPosition = 'center';
      avatar.textContent = '';
      avatar.classList.add('has-photo');
    } else {
      avatar.textContent = initials(profile.name || currentUser.name);
      avatar.classList.remove('has-photo');
    }
  }

  if (nameEl) nameEl.textContent = profile.name || currentUser.name;
  if (metaEl) metaEl.textContent = `${profile.city || 'AD Fonte de Vida'} · ${roleLabels[currentUser.role] || 'Jovem'}`;

  const exempt = isJourneyExempt();
  document.getElementById('journeySection')?.classList.toggle('hidden', exempt);
  document.getElementById('perfilAccess')?.classList.toggle('hidden', !exempt);
  if (exempt) renderPerfilAccess(card);
  else {
    const eyebrow = card.querySelector('.eyebrow');
    if (eyebrow) eyebrow.textContent = 'Membro Next';
    renderJourney();
  }
}

// Perfil da liderança/coordenação/pastoral: nível de acesso, equipes e atalhos.
function renderPerfilAccess(card) {
  const { level, coordIds } = getMinistryAccess();
  const role = roleLabels[currentUser.role] || 'Liderança';
  const all = getCoordinations();
  const info = {
    geral:       { title: 'Liderança geral', eyebrow: 'Liderança Next', text: 'Você acompanha e edita todas as equipes do Next.', teams: all.map(c => c.id) },
    pastoral:    { title: 'Pastoral', eyebrow: 'Pastoral Next', text: 'Você acompanha todas as equipes do Next (somente consulta).', teams: all.map(c => c.id) },
    coordenacao: { title: 'Coordenação', eyebrow: 'Coordenação Next', text: coordIds.length > 1 ? 'Você coordena as equipes abaixo.' : 'Você coordena a equipe abaixo.', teams: coordIds },
  }[level] || { title: role, eyebrow: 'Liderança Next', text: 'Você faz parte da liderança do Next.', teams: [] };

  const eyebrow = card.querySelector('.eyebrow');
  if (eyebrow) eyebrow.textContent = info.eyebrow;
  document.getElementById('perfilAccessTitle').textContent = info.title;
  document.getElementById('perfilAccessText').textContent =
    `${info.text} A Jornada da Vida e o envio de certificados não são exigidos para o seu perfil.`;
  document.getElementById('perfilAccessTeams').innerHTML = info.teams
    .map(id => `<span class="small-badge">${escapeHtml(coordName(id))}</span>`).join('');

  const links = [
    ['servos', '👥 Área dos Servos'], ['escalas', '📅 Montar escalas'], ['gestao', canManage() ? '⚙️ Gestão' : '⚙️ Gerir equipe'],
    ['mensagens', '✉️ Mensagens'], ['configuracoes', '✏️ Editar perfil'],
  ].filter(([view]) => canView(view));
  const box = document.getElementById('perfilAccessLinks');
  box.innerHTML = links.map(([view, label]) =>
    `<button class="ghost-button" type="button" data-go="${view}">${label}</button>`).join('');
  box.querySelectorAll('[data-go]').forEach(btn => btn.addEventListener('click', () => setView(btn.dataset.go)));
}

