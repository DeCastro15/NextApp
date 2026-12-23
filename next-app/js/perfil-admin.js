// Next · perfil, cadastros da gestão e pedidos de oração
// Arquivo carregado por next.html; a ordem dos <script> importa.

function getBaseProfile() {
  return {
    name: currentUser.name || "Jovem Next",
    age: currentUser.age || "",
    birthday: currentUser.birthday || "",
    phone: currentUser.phone || "",
    responsible: currentUser.responsible || "",
    role: roleLabels[currentUser.role] || "Membro Next",
    photo: currentUser.photo || "",
    city: currentUser.city || "",
  };
}

function getProfileFromStorage() {
  return {...getBaseProfile(),...currentUser,...personNext(currentUser.id),role:roleLabels[currentUser.role]};
}

function getProfileInitials(name) {
  return initials(name || currentUser.name);
}

// Foto exibida do usuário atual: a enviada no perfil (sem foto, a tela mostra as iniciais).
function getEffectivePhoto(profile) {
  return profile?.photo || "";
}

function applyProfile(profile) {
  const name = profile.name || currentUser.name || "Jovem Next";
  const age = profile.age ? `${profile.age} anos` : "13 a 17 anos";
  const role = profile.role || roleLabels[currentUser.role] || "Membro Next";
  const shortName = getProfileInitials(name);
  const effectivePhoto = getEffectivePhoto(profile);
  const settingsAvatar = document.querySelector("#settingsAvatar");
  const profilePill = document.querySelector(".profile-pill");

  document.querySelector("#settingsPreviewName").textContent = name;
  document.querySelector("#settingsPreviewMeta").textContent = `${age} | ${role}`;
  settingsAvatar.textContent = shortName;
  profilePill.querySelector("span").textContent = shortName;

  // Troque o bloco if/else de foto por:
  if (effectivePhoto) {
    settingsAvatar.style.backgroundImage = `url("${effectivePhoto}")`;
    profilePill.style.backgroundImage = `url("${effectivePhoto}")`;
    settingsAvatar.classList.add("has-photo");
    profilePill.classList.add("has-photo");
  } else {
    settingsAvatar.style.backgroundImage = "";
    profilePill.style.backgroundImage = "";
    settingsAvatar.classList.remove("has-photo");
    profilePill.classList.remove("has-photo");
  }
}

function fillProfileForm(profile) {
  document.querySelector("#profileName").value = profile.name || currentUser.name || "";
  document.querySelector("#profileAge").value = profile.age || "";
  document.querySelector("#profileBirthday").value = profile.birthday || "";
  document.querySelector("#profilePhone").value = profile.phone || "";
  const youth=currentUser.role==='jovem';
  elNext('guardianFields').style.display=youth?'contents':'none';
  elNext('guardianPhone').value=profile.guardianPhone||'';
  elNext('guardianEmail').value=profile.guardianEmail||'';
  elNext('guardianStatus').textContent=({confirmed:'Vínculo confirmado',rejected:'Indicação recusada. Confira e altere os dados.',pending:'Aguardando confirmação da liderança'})[profile.guardianState]||'';
  elNext('cellCurrent').textContent=nextCell(profile);
  elNext('requestCell').innerHTML='<option value="">Manter célula atual</option>'+window.NEXT_CELLS.filter(c=>c.id!==profile.cellId).map(c=>`<option value="${c.id}">Solicitar · ${escapeHtml(c.name)}</option>`).join('');
  const birth=elNext('profileBirthday'),age=elNext('profileAge');
  birth.max=todayIso();
  birth.oninput=()=>{age.readOnly=!!birth.value;if(birth.value)age.value=ageNext(birth.value);};
  birth.oninput();
  
  const respGroup = document.querySelector("#responsibleFieldGroup");
  const respInput = document.querySelector("#profileResponsible");
  
  if (respGroup && respInput) {
    const hiddenRoles = ["admin", "lider", "pastor", "missionaria"];
    
    if (hiddenRoles.includes(currentUser.role)) {
      respGroup.style.display = "none";
    } else if (currentUser.role === "responsavel") {
      respGroup.style.display = "grid";
      respGroup.childNodes[0].textContent = "Responsável por";
      respInput.placeholder = "Nome do filho / jovem";
      respInput.value=getUsers().filter(u=>u.guardianId===currentUser.id&&u.guardianState==='confirmed').map(u=>u.name).join(', ');respInput.readOnly=true;
    } else {
      respGroup.style.display = "grid";
      respGroup.childNodes[0].textContent = "Responsável";
      respInput.placeholder = "Nome do responsável";
      respInput.value = profile.responsible || "";
    }
  }

  document.querySelector("#profileRole").value = profile.role || roleLabels[currentUser.role] || "Membro Next";
  const citySelect = document.querySelector("#profileCity");
  if (citySelect) citySelect.value = profile.city || "";
  profilePhotoData = profile.photo || "";
  applyProfile(profile);
}

async function saveProfile(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const profile = {
    name: document.querySelector("#profileName").value.trim(),
    age: document.querySelector("#profileAge").value,
    birthday: document.querySelector("#profileBirthday").value,
    phone: document.querySelector("#profilePhone").value.trim(),
    responsible: document.querySelector("#profileResponsible").value.trim(),

    photo: profilePhotoData,
    city: document.querySelector("#profileCity")?.value || "",
    };
  if(!profile.name)return alert('Informe seu nome.');
  if(profile.birthday)profile.age=ageNext(profile.birthday);
  if(profile.age!==''&&profile.age<13)return alert('Confira a data de nascimento. Idade mínima de 13 anos.');
  if(currentUser.role==='jovem'){
    if(profile.age && profile.age<18&&!profile.responsible)return alert('Informe o responsável.');
    profile.guardianPhone=elNext('guardianPhone').value.trim();
    profile.guardianEmail=elNext('guardianEmail').value.trim();
    const c=window.NEXT_CELLS.find(c=>c.id===elNext('requestCell').value);
    if(c){
     for(const a of getAll('next_cell_interests',[]).filter(a=>a.userId===currentUser.id&&a.status==='pending'))saveItem('next_cell_interests',{...a,status:'cancelled'});
     saveItem('next_cell_interests',{id:uidNext(),cellId:c.id,cellName:c.name,userId:currentUser.id,userName:profile.name,userCity:profile.city,createdAt:Date.now(),status:'pending'});
     toast('Solicitação de célula enviada à liderança.','success');
     renderCalendar();
    }
  }else delete profile.responsible;
  const message = document.querySelector("#profileMessage");
  // savePersonal devolve null só quando o servidor recusa (sem nada para mudar, está tudo certo).
  if (!(await submitWrite(form, message, async () => (await savePersonal(currentUser.id,profile,true)) !== null))) return;
  fillProfileForm(getProfileFromStorage());
  message.textContent =
    USE_MOCK_DB ? "Perfil salvo neste navegador." : "Perfil salvo na nuvem! ✓";
  }


function renderEventAudienceOptions() {
  const options = [
    ["geral", "Geral (jovens e responsaveis)"],
    ["jovens", "Somente jovens"],
    ["responsaveis", "Somente responsaveis"],
    ["servos", "Somente servos"],
  ];
  if (canManage()) options.push(["lideres", "Somente lideres"]);

  document.querySelector("#eventAudience").innerHTML = options
    .map(([value, label]) => `<option value="${value}">${label}</option>`)
    .join("");
}

function renderServoOptions() {
  if (!canSeeServantStatus()) return;
  const access = getMinistryAccess();
  const jovens = getUsers().filter(user => user.role === "jovem" && (access.level === "geral" || canEditServo(user, access)));
  const selectEl = document.querySelector("#servoUser");
  if (!selectEl) return;

  // Áreas de atuação = coordenações cadastradas (vínculos independentes)
  const checksEl = document.querySelector("#servoDeptChecks");
  if (checksEl) {
    checksEl.innerHTML = getCoordinations().filter(c => c.id !== "Servo").map(c => `
      <label class="toggle-row" style="flex: 1; min-width: 110px;">
        <input type="checkbox" class="servo-dept-check" value="${escapeHtml(c.id)}" />
        <span>${escapeHtml(c.name)}</span>
      </label>`).join("");
    if (!selectEl._deptSync) {
      selectEl._deptSync = true;
      selectEl.addEventListener("change", () => {
        const u = getUsers().find(x => x.id === selectEl.value);
        const types = u?.servoType || [];
        document.querySelectorAll(".servo-dept-check").forEach(c => { c.checked = types.includes(c.value); });
      });
    }
  }
  selectEl.innerHTML = jovens
    .map((user) => {
       const typeStr = user.hasServo ? ` - Ativo (${formatServoType(user.servoType)})` : "";
       return `<option value="${user.id}">${escapeHtml(user.name)}${typeStr}</option>`;
    })
    .join("");
  document.querySelectorAll(".servo-dept-check").forEach(c => {
    c.disabled = !canEditCoordination(c.value,access);
    c.closest("label").style.display = c.disabled ? "none" : "";
  });
  selectEl.dispatchEvent(new Event("change"));
}

function giveServoRole(event) {
  event.preventDefault();
  if (!canSeeServantStatus()) return;
  const userId = document.querySelector("#servoUser").value;
  const user = getUsers().find((item) => item.id === userId);
  if (!user) return;

  const checks = Array.from(document.querySelectorAll(".servo-dept-check"));
  const access = getMinistryAccess();
  if (access.level !== 'geral' && !canEditServo(user, access)) return;
  const types = servantCoordIds(user).filter(id => !canEditCoordination(id,access));
  checks.forEach(c => {
    if (c.checked && canEditCoordination(c.value,access)) types.push(c.value);
  });

  if(!types.length&&!confirm('Encerrar os vínculos e arquivar a ficha?'))return;
  if(!changeTeams(user.id,types))return toast('Para incluir, aprove a inscrição na equipe de destino.','warn');
  elNext('servoMessage').textContent=user.name+(types.length?' · '+formatServoType(types):' · Ficha arquivada');
  renderServoFichas();renderServoReports();renderNotices();
  renderServoOptions();
}

function renderPrayerAdminList() {
  if (!canManage()) return;
  const prayers = getPrayers().filter(p => !p.reply).slice(0, 20);
  const list = document.querySelector("#prayerAdminList");
  if (!list) return;

  if (!prayers.length) {
    list.innerHTML = `<p class="safety-note">Nenhum pedido de oração pendente. 🙏</p>`;
    return;
  }

  list.innerHTML = prayers.map((prayer) => {
    const displayName = prayer.anonymous && !canManageAll() ? "Anônimo" : prayer.senderName;
    const hasReply = prayer.reply;
    const canReply = canManage() && prayer.wantsReply;

    return `
      <article class="admin-list-item" style="gap: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: start; gap: 8px;">
          <strong>${escapeHtml(displayName)}</strong>
          <span class="small-badge">${prayer.wantsReply ? "Quer resposta" : "Sem resposta"}</span>
        </div>
        <p>${escapeHtml(prayer.text)}</p>
        ${hasReply ? `
          <div style="background: rgba(47,115,248,0.07); border-left: 3px solid var(--blue); padding: 8px 12px; border-radius: 0 6px 6px 0; margin-top: 4px;">
            <span class="eyebrow" style="color: var(--blue);">Resposta da liderança</span>
            <p style="margin: 4px 0 0; font-size: 0.9rem;">${escapeHtml(prayer.reply)}</p>
          </div>
        ` : ""}
        ${canReply ? `
          <div class="prayer-reply-row">
            <input type="text"
              id="reply-${prayer.id}"
              placeholder="Escreva uma resposta..."
              style="min-height: 40px; font-size: 0.88rem; padding: 8px 10px;"
            />
            <button
              class="primary-button compact"
              type="button"
              data-reply-prayer="${prayer.id}"
              style="min-height: 40px; padding: 0 14px; font-size: 0.85rem;">
              Responder
            </button>
          </div>
        ` : ""}
      </article>
    `;
  }).join("");
}

// Painel de confirmação semanal de células (visível para líderes na aba Gestão)
function renderCellWeekPanel() {
  const container = document.querySelector('#cellWeekPanel');
  if (!container) return;
  if (!canManage()) { container.style.display = 'none'; return; }

  const cells = (window.NEXT_CELLS || []).filter(cell => {
    // Mostra apenas as células cujos líderes incluem o usuário logado (ou todas para admin/pastor)
    if (canManageAll()) return true;
    return cell.leaders.some(l => l.toLowerCase().includes(currentUser.name.toLowerCase()));
  });

  if (!cells.length) {
    container.innerHTML = '<p class="safety-note">Nenhuma célula vinculada ao seu perfil.</p>';
    return;
  }

  const confirmations = getCellConfirmations();
  const today = new Date();
  const thisWeekKey = getIsoWeekKey(today);

  container.style.display = 'block';
  container.innerHTML = cells.map(cell => {
    const confirmedWeek = confirmations[cell.id];
    const nextAllowed   = confirmedWeek ? shiftWeekKey(confirmedWeek, 1) : thisWeekKey;
    const alreadyDone   = confirmedWeek === thisWeekKey;
    const isBlocked     = !alreadyDone && nextAllowed > thisWeekKey;

    // Data da próxima ocorrência desta célula
    const nextDate = getUnlockedCellDate(cell.id, cell.weekdayNum);
    const dateLabel = nextDate
      ? nextDate.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })
      : 'Aguardando confirmação da semana anterior';

    let statusBadge = '';
    let actionHtml  = '';

    if (alreadyDone) {
      statusBadge = `<span class="small-badge badge-ok">✓ Confirmada</span>`;
      actionHtml  = `<p style="font-size:0.82rem;color:var(--muted);margin-top:6px;">Próxima: ${dateLabel}</p>`;
    } else if (isBlocked) {
      statusBadge = `<span class="small-badge badge-blocked">Bloqueada</span>`;
      actionHtml  = `<p style="font-size:0.82rem;color:var(--muted);margin-top:6px;">Confirme a semana atual para desbloquear a próxima.</p>`;
    } else {
      statusBadge = `<span class="small-badge badge-pending">Pendente</span>`;
      actionHtml  = `
        <p style="font-size:0.82rem;color:var(--muted);margin-top:4px;">Próximo encontro: <strong>${dateLabel}</strong></p>
        <button class="primary-button compact btn-confirm-cell-week" data-cell-id="${cell.id}" type="button"
          style="margin-top:10px;font-size:0.82rem;min-height:36px;width:100%;">
          ✓ Confirmar célula desta semana
        </button>
      `;
    }

    return `
      <article class="admin-list-item" style="gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
          <div>
            <strong style="font-size:1.05rem;">${cell.name}</strong>
            <span style="display:block;font-size:0.8rem;color:var(--blue);font-weight:800;text-transform:uppercase;">
              ${cell.day} às ${cell.time} · ${cell.location}
            </span>
          </div>
          ${statusBadge}
        </div>
        ${actionHtml}
      </article>
    `;
  }).join('');
}

function renderApplicationsList() {
  const list = document.querySelector("#applicationsAdminList");
  if (!list) return;
  
  // Puxa as inscrições que ainda não foram resolvidas
  const apps = getAll("next_applications", []).filter(a => a.status === "pending" && canEditCoordination(a.dept));

  list.innerHTML = apps.length
    ? apps.map(app => `
        <article class="admin-list-item" style="gap: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: start;">
            <div>
              <strong style="font-size: 1.05rem;">${escapeHtml(app.userName)}</strong>
              <span style="display: block; font-size: 0.8rem; color: var(--blue); font-weight: 800; text-transform: uppercase;">Deseja: ${escapeHtml(coordName(app.dept))}</span>
            </div>
            <span class="small-badge">${app.userAge}</span>
          </div>
          <p style="font-size: 0.85rem;"><strong>Motivo:</strong> ${escapeHtml(app.reason)}</p>
          <p style="font-size: 0.85rem; margin-top: 0;"><strong>Batizado:</strong> ${app.isBaptized} | <strong>Fundamentos:</strong> ${app.hasFundamentals}</p>
          <div style="display: flex; gap: 8px; margin-top: 6px;">
            <button class="primary-button compact btn-approve-app" data-app-id="${app.id}" type="button" style="flex: 1; font-size: 0.8rem; min-height: 36px; padding: 0;">Adicionar à Equipe</button>
            <button class="ghost-button btn-discuss-app" data-app-id="${app.id}" type="button" style="flex: 1; font-size: 0.8rem; min-height: 36px; padding: 0;">Marcar Conversa</button>
          </div>
        </article>
      `).join("")
    : `<p class="safety-note">Nenhuma inscrição pendente no momento.</p>`;
}

// Novos cadastros: só depois da aprovação a pessoa vê a lista completa de jovens.
function renderPendingAccounts() {
  const root = document.getElementById('pendingAccounts');
  if (!root || !canManage()) return;
  const pending = getUsers().filter(u => !isApprovedAccount(u));
  // Menores de 18 anos: a liderança aprova direto; o selo só informa a situação do responsável.
  const status = u => {
    const minor = isMinorUser(u);
    if (minor === null) return { note: 'Idade não informada: confira antes de aprovar.', blocked: false };
    if (!minor) return { note: '', blocked: false };
    return { blocked: false, note: hasGuardianConsent(u) ? 'Menor de idade · autorizado pelo responsável' : 'Menor de idade' };
  };
  root.innerHTML = '<h3>Novos cadastros</h3>' + (pending.map(u => { const st = status(u); return `
    <article class="ficha-readonly" data-id="${escapeHtml(u.id)}">
      <strong>${escapeHtml(u.name)}</strong>
      <span>${escapeHtml([u.email, u.city].filter(Boolean).join(' · '))}</span>
      ${st.note ? `<span class="small-badge ${st.blocked ? 'badge-pending' : 'badge-ok'}">${st.note}</span>` : ''}
      <div><button class="ficha-chip" type="button" data-approve ${st.blocked ? 'disabled' : ''}>Aprovar</button></div>
    </article>`; }).join('') || '<p class="safety-note">Nenhum cadastro aguardando aprovação.</p>');
  root.onclick = e => {
    const id = e.target.closest('[data-approve]:not([disabled])') && e.target.closest('article')?.dataset.id;
    if (!id || !canManage()) return;
    saveItem('next_users', { id, approved: true, approvedAt: Date.now(), approvedBy: currentUser.name });
    toast('Cadastro aprovado.', 'success');
    renderPendingAccounts();
  };
}

function renderAdminLists() {
  if (!canSeeServantStatus()) return;
  renderServoOptions();
  renderApplicationsList();
  if (!canManage()) return;
  renderGuardians();
  renderCreateAccountPanel();
  renderPendingAccounts();
  renderDeletionRequests();
  renderEventAudienceOptions();
  renderPrayerAdminList();
  renderCellPendingList();
  renderCellWeekPanel();
  renderJourneyApprovalList();
  renderRoleAdminOptions();
}

function renderCellPendingList() {
  if (!canManage()) return;
  const container = document.querySelector("#cellPendingAdminList");
  if (!container) return;

  const interests = dbApi?.getAll("next_cell_interests") || [];
  const pending = interests.filter(i => i.status === "pending");

  if (!pending.length) {
    container.innerHTML = "<p class='safety-note'>Nenhum jovem aguardando confirmação de célula.</p>";
    return;
  }

  const cells = window.NEXT_CELLS || [];

  container.innerHTML = pending.map(item => {
    const cell = cells.find(c => c.id === item.cellId);
    return `
      <article class="admin-list-item" style="gap:8px;">
        <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;">
          <div>
            <strong style="font-size:1.05rem;">${escapeHtml(item.userName)}</strong>
            <span style="display:block;font-size:0.8rem;color:var(--blue);font-weight:800;text-transform:uppercase;">
              ${escapeHtml(item.cellName)} · ${escapeHtml(item.userCity || "Cidade não informada")}
            </span>
          </div>
          <span class="small-badge badge-pending">
            Pendente
          </span>
        </div>
        ${cell ? `<p style="font-size:0.82rem;color:var(--muted);">📅 ${cell.day} às ${cell.time} · 📍 ${cell.location}</p>` : ""}
        <div class="btn-row">
          <button class="primary-button compact btn-confirm-cell" data-interest-id="${item.id}" data-user-name="${escapeHtml(item.userName)}" type="button">
            Confirmar presença
          </button>
          <button class="ghost-button btn-contact-cell" data-interest-id="${item.id}" data-user-id="${item.userId}" data-user-name="${escapeHtml(item.userName)}" type="button">
            Entrar em contato
          </button>
        </div>
      </article>
    `;
  }).join("");
}

async function savePost(event) {
  event.preventDefault();
  if (!canManage()) return;
  const form = event.currentTarget;
  const message = document.querySelector("#postMessage");
  const title = document.querySelector("#postTitle").value.trim();
  const text = document.querySelector("#postText").value.trim();
  if (!title || !text) return;

  const saved = await submitWrite(form, message, () => saveItem("next_posts", {
    id: `p_${Date.now()}`,
    tag: document.querySelector("#postTag").value.trim() || "Aviso",
    title,
    text,
    senderId: currentUser.id,
    senderName: currentUser.name,
    createdAt: Date.now(),
  }));
  if (!saved) return;

  form.reset();
  message.textContent = "Aviso publicado no feed.";
  renderFeed();
}

async function saveEvent(event) {
  event.preventDefault();
  if (!canManage()) return;
  const form = event.currentTarget;
  const message = document.querySelector("#eventMessage");
  const iso = document.querySelector("#eventDate").value;
  const title = document.querySelector("#eventTitle").value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !title) {
    message.textContent = "Informe a data e o título do evento.";
    return;
  }
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const detail = document.querySelector("#eventDetail").value.trim() || title;

  const saved = await submitWrite(form, message, () => saveItem("next_events", {
    id: `e_${Date.now()}`,
    date: String(day),
    month: date.toLocaleDateString("pt-BR", { month: "long" }),
    year,
    weekDay: date.toLocaleDateString("pt-BR", { weekday: "long" }),
    time: document.querySelector("#eventTime").value.trim() || "--",
    title,
    text: detail,
    detail,
    location: "AD Fonte de Vida",
    audience: document.querySelector("#eventAudience").value,
  }));
  if (!saved) return;

  form.reset();
  renderEventAudienceOptions();
  message.textContent = `Evento adicionado na agenda em ${date.toLocaleDateString("pt-BR")}.`;
  showAgendaMonth(date);
  renderHeroNext();
}

async function saveProduct(event) {
  event.preventDefault();
  if (!canManage()) return;
  const form = event.currentTarget;
  const message = document.querySelector("#productMessage");
  const title = document.querySelector("#productTitle").value.trim();
  if (!title) return;

  const saved = await submitWrite(form, message, () => saveItem("next_products", {
    id: `prod_${Date.now()}`,
    title,
    text: document.querySelector("#productText").value.trim() || "Produto Next.",
    price: document.querySelector("#productPrice").value.trim() || "Consultar",
    available: true,
  }));
  if (!saved) return;

  form.reset();
  message.textContent = "Produto adicionado na loja.";
  renderShop();
}

async function savePrayer(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const text = form.elements.pedido.value.trim();
  if (!text) return;

  const message = document.querySelector("#prayerMessage");
  const saved = await submitWrite(form, message, () => saveItem("next_prayers", {
    id: `pr_${Date.now()}`,
    senderId: currentUser.id,
    senderName: currentUser.name,
    anonymous: form.elements.identificacao.value === "anonimo",
    wantsReply: form.elements.retorno.checked,
    text,
    createdAt: Date.now(),
  }));
  if (!saved) return;

  message.textContent = "Pedido enviado para a liderança! 🙏";
  form.reset();
  renderMyPrayers();
  renderPrayerAdminList();
}

// ── Continuar conversa após resposta da liderança ──
const PRAYER_PROMPT_DISMISSED_KEY = `next_prayer_prompt_dismissed:${currentUser?.id}`;

function getDismissedPrayerPrompts() {
  try {
    return JSON.parse(localStorage.getItem(PRAYER_PROMPT_DISMISSED_KEY)) || [];
  } catch {
    return [];
  }
}

function dismissPrayerPrompt(prayerId) {
  const list = getDismissedPrayerPrompts();
  if (!list.includes(prayerId)) {
    list.push(prayerId);
    localStorage.setItem(PRAYER_PROMPT_DISMISSED_KEY, JSON.stringify(list));
  }
}

function openLeaderChatFor(prayer, anonymous) {
  const leaders = chatLeaders();
  const leader = leaders.find(l => l.id === prayer.repliedById)
    || leaders.find(l => l.name === prayer.repliedBy) || leaders[0];
  if (!leader) return toast("Nenhum líder disponível no momento.", "warn");

  chatTargetName = leader.name;
  chatTargetId = leader.id;

  setView("conversa");
  renderChatContacts();
  renderYoungChat();

  const anonCheckbox = document.querySelector("#anonymousChat");
  if (anonCheckbox) anonCheckbox.checked = !!anonymous;
}

function continuePrayerChat(prayerId) {
  const prayer = getPrayers().find(p => p.id === prayerId);
  if (!prayer) return;
  dismissPrayerPrompt(prayerId);

  if (prayer.anonymous) {
    showChoiceModal("Quer continuar a conversa como anônimo?", [
      { label: "Sim, continuar anônimo", onClick: () => openLeaderChatFor(prayer, true) },
      { label: "Não, mostrar meu nome", primary: true, onClick: () => openLeaderChatFor(prayer, false) },
    ]);
  } else {
    openLeaderChatFor(prayer, false);
  }
}

function dismissPrayerChatPrompt(prayerId) {
  dismissPrayerPrompt(prayerId);
  renderMyPrayers();
}

function renderMyPrayers() {
  const container = document.querySelector("#myPrayersList");
  if (!container) return;

  const myPrayers = getPrayers()
    .filter(p => p.senderId === currentUser.id)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 5);

  if (!myPrayers.length) {
    container.innerHTML = "";
    return;
  }

  const dismissed = getDismissedPrayerPrompts();

  container.innerHTML = myPrayers.map(prayer => {
    const showContinuePrompt = Boolean(prayer.reply) && !dismissed.includes(prayer.id);

    const replyHtml = prayer.reply ? `
      <div style="background: rgba(47,115,248,0.07); border-left: 3px solid var(--blue); padding: 8px 12px; border-radius: 0 6px 6px 0; margin-top: 8px;">
        <span class="eyebrow" style="color: var(--blue); font-size: 0.7rem;">Resposta da liderança</span>
        <p style="margin: 4px 0 0; font-size: 0.9rem; font-weight: 700; color: var(--ink);">${escapeHtml(prayer.reply)}</p>
        <span style="font-size: 0.75rem; color: var(--muted);">— ${escapeHtml(prayer.repliedBy || "Liderança")}</span>
      </div>
    ` : (prayer.wantsReply ? `<p style="font-size: 0.82rem; color: var(--muted); margin-top: 6px; font-style: italic;">Aguardando resposta da liderança...</p>` : "");

    const continuePromptHtml = showContinuePrompt ? `
      <div class="prayer-continue-row">
        <span style="font-size: 0.82rem; color: var(--muted); font-weight: 700;">Precisa falar mais sobre isso?</span>
        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
          <button class="ghost-button" type="button" data-prayer-dismiss="${prayer.id}" style="padding: 4px 12px; min-height: 32px; font-size: 0.78rem;">Não, obrigado</button>
          <button class="primary-button compact" type="button" data-prayer-continue="${prayer.id}" style="padding: 4px 12px; min-height: 32px; font-size: 0.78rem;">Continuar conversa</button>
        </div>
      </div>
    ` : "";

    return `
      <article style="border: 1px solid var(--line); border-radius: 8px; padding: 14px; background: var(--surface);">
        <p style="margin: 0 0 6px; font-size: 0.9rem;">${escapeHtml(prayer.text)}</p>
        <span class="small-badge" style="font-size: 0.72rem;">${prayer.anonymous ? "Anônimo" : "Identificado"}</span>
        ${replyHtml}
        ${continuePromptHtml}
      </article>
    `;
  }).join("");

  if (!container._bound) {
    container._bound = true;
    container.addEventListener("click", (event) => {
      const continueBtn = event.target.closest("[data-prayer-continue]");
      if (continueBtn) { continuePrayerChat(continueBtn.dataset.prayerContinue); return; }

      const dismissBtn = event.target.closest("[data-prayer-dismiss]");
      if (dismissBtn) { dismissPrayerChatPrompt(dismissBtn.dataset.prayerDismiss); return; }
    });
  }
}

