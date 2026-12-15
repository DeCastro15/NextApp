// Next · conversas, grupos das equipes e caixa da liderança
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ── Mobile chat: navegação estilo WhatsApp ──────────────
function isMobileView() {
  return window.innerWidth <= 640;
}

function openMobileChat(layoutEl) {
  if (!isMobileView() || !layoutEl) return;
  layoutEl.classList.add('mobile-chat-open');
}

function closeMobileChat(layoutEl) {
  if (!layoutEl) return;
  layoutEl.classList.remove('mobile-chat-open');
}

function ensureChatBackBtn(chatHeadEl, layoutEl) {
  if (!chatHeadEl || !layoutEl) return;
  if (chatHeadEl.querySelector('.chat-back-btn')) return; // já existe
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'chat-back-btn';
  btn.setAttribute('aria-label', 'Voltar');
  btn.innerHTML = '&#8592;';
  btn.addEventListener('click', () => closeMobileChat(layoutEl));
  chatHeadEl.insertBefore(btn, chatHeadEl.firstChild);
}

function renderChatContacts() {
  const listEl = document.querySelector("#leaderList");
  if (!listEl) return;

  const isLeader = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
  
  document.querySelector("#chatListEyebrow").textContent = isLeader ? "Nova conversa" : "Escolha alguém";
  document.querySelector("#chatListTitle").textContent = isLeader ? "Jovens do Next" : "Líderes disponíveis";
  
  let contactsHTML = "";

  if (!isLeader) {
     const filteredLeaders = leaderNames.filter(name => name.toLowerCase().includes(chatSearchTerm));
     if (!chatTargetName && filteredLeaders.length > 0) {
         chatTargetName = filteredLeaders[0];
         chatTargetId = currentUser.id;
     }
     contactsHTML = filteredLeaders.map(leader => {
        const active = leader === chatTargetName ? "active" : "";
        return `
          <button class="leader-item ${active}" type="button" data-chat-target="true" data-chat-name="${leader}" data-chat-id="${currentUser.id}">
            ${leaderAvatarHtml(leader)}
            <span class="leader-label"><strong>${leader}</strong></span>
          </button>
        `;
     }).join("");
  } else {
     const jovens = getUsers().filter(u => u.role === "jovem" && u.name.toLowerCase().includes(chatSearchTerm));
     if (!chatTargetId && jovens.length > 0) {
         chatTargetName = jovens[0].name;
         chatTargetId = jovens[0].id;
     }
     contactsHTML = jovens.map(jovem => {
        const active = jovem.id === chatTargetId ? "active" : "";
        const shortName = getProfileInitials(jovem.name);
        return `
          <button class="leader-item ${active}" type="button" data-chat-target="true" data-chat-name="${escapeHtml(jovem.name)}" data-chat-id="${jovem.id}">
            <span class="leader-avatar">${escapeHtml(shortName)}</span>
            <span class="leader-label"><strong>${escapeHtml(jovem.name)}</strong></span>
          </button>
        `;
     }).join("");
  }

  listEl.innerHTML = contactsHTML || `<p class="safety-note">Nenhum contato encontrado.</p>`;
}

function scrollChatToBottom(windowEl, force = false) {
  if (!windowEl) return;
  const isNearBottom = windowEl.scrollHeight - windowEl.scrollTop - windowEl.clientHeight < 80;
  if (force || isNearBottom) {
    windowEl.scrollTop = windowEl.scrollHeight;
  }
}

function renderYoungChat() {
  const chatWindow = document.querySelector("#chatWindow");
  if (!chatWindow) return;

  const isLeader = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
  
  const anonToggle = document.querySelector(".anon-toggle");
  if (anonToggle) anonToggle.style.display = isLeader ? "none" : "flex";

  let targetLeaderName;
  if (isLeader) {
    targetLeaderName = leaderNames.find(n =>
      currentUser.name.toLowerCase().includes(n.toLowerCase())
    ) || currentUser.name;
  } else {
    targetLeaderName = chatTargetName;
  }
  const targetUserId = isLeader ? chatTargetId : currentUser.id;

  const threadId = threadIdFor(targetLeaderName, targetUserId);

  const messages = getMessages()
    .filter((m) => m.threadId === threadId)
    .map(m => ({ ...m, createdAt: Number(m.createdAt) || 0 })) // ← normaliza tipo
    .sort((a, b) => a.createdAt - b.createdAt);

  document.querySelector("#chatLeaderName").textContent = chatTargetName || "Selecione alguém";
  
  const chatAvatar = document.querySelector("#chatLeaderAvatar");
  if (chatAvatar && chatTargetName) {
    if (isLeader) {
       chatAvatar.innerHTML = getProfileInitials(chatTargetName);
       chatAvatar.classList.remove("has-photo");
    } else {
       chatAvatar.innerHTML = leaderPhotos[chatTargetName]
         ? `<img src="${leaderPhotos[chatTargetName]}" alt="" />`
         : initials(chatTargetName);
       chatAvatar.classList.toggle("has-photo", Boolean(leaderPhotos[chatTargetName]));
    }
  }

  chatWindow.innerHTML = messages.length
    ? messages
        .map((message) => {
          const isMine = message.senderId === currentUser.id;
          return `
            <div class="chat-bubble ${isMine ? "young" : "leader"}">
              <strong>${escapeHtml(senderLabel(message))}</strong><br>
              ${escapeHtml(message.text)}
            </div>
          `;
        })
        .join("")
    : `<div class="chat-bubble system">Inicie a conversa enviando uma mensagem.</div>`;

  scrollChatToBottom(chatWindow);
}

let currentGroupId = "Geral";
const groupNames = {
  "Geral": "Geral (Todos os Servos)",
  "Servo": "Equipe de Servos",
  "Integracao": "Equipe de Integração",
  "Intercessao": "Equipe de Intercessão"
};

function renderGroupList() {
  const listEl = document.querySelector("#groupList");
  if (!listEl) return;

  const today = new Date().getDate();
  const cultStatus = getValue("next_cult_status", "inativo");
  const allScales = getAll("next_scales", []);
  const events = scaleEvents().filter(e => audienceAllowed(e.audience));

  let myGroups = [];
  let isAnyEventValid = false;

  const todayDate = new Date();
  todayDate.setHours(0, 0, 0, 0);

  const upcomingEvents = events.filter(e => {
    const eventDate = new Date(parseEventDate(e));
    const diffMs = eventDate - todayDate;
    const diffDays = Math.round(diffMs / 86400000);

    if (diffDays === 0 && cultStatus === "Finalizado") return false;
    return diffDays >= 0 && diffDays <= 7;
  });

  if (upcomingEvents.length > 0) {
    if (canUseMinistryTools()) {
      myGroups = ["Geral", ...visibleCoordIds()];
      isAnyEventValid = true;
    } else {
      const myUpcomingScales = allScales.filter(scale => {
        const isUpcoming = upcomingEvents.some(e => e.id === scale.eventId);
        const isAssigned = scale.assignments.some(a => a.userId === currentUser.id);
        return isUpcoming && isAssigned && isServoSchedulable(currentUser.id,scale.dept);
      });

      if (myUpcomingScales.length > 0) {
        myGroups = ["Geral"];
        myUpcomingScales.forEach(scale => {
          if (!myGroups.includes(scale.dept)) myGroups.push(scale.dept);
        });
        isAnyEventValid = true;
      }
    }
  }

  const formInput = document.querySelector("#groupChatInput");
  const submitBtn = document.querySelector("#groupChatForm button");

  if (!isAnyEventValid || myGroups.length === 0) {
     listEl.innerHTML = `<p class="safety-note" style="margin-top: 0;">Nenhum grupo ativo. Os chats abrem 1 semana antes do culto exclusivamente para a equipe escalada e somem após o encerramento.</p>`;
     if (formInput) formInput.disabled = true;
     if (submitBtn) submitBtn.disabled = true;
     currentGroupId = null;
     renderGroupChat(); 
     return;
  }

  if (!myGroups.includes(currentGroupId)) {
     currentGroupId = myGroups[0];
  }

  if (formInput) formInput.disabled = false;
  if (submitBtn) submitBtn.disabled = false;

  listEl.innerHTML = myGroups.map(groupId => {
    const active = groupId === currentGroupId ? "active" : "";
    return `
      <button class="leader-item ${active}" type="button" data-group-target="${groupId}">
        <span class="leader-avatar" style="background: var(--blue);">#</span>
        <span class="leader-label"><strong>${escapeHtml(groupNames[groupId] || coordName(groupId))}</strong></span>
      </button>
    `;
  }).join("");
}

function renderGroupChat() {
  const windowEl = document.querySelector("#groupChatWindow");
  const banner = document.querySelector("#pinnedMessageBanner");
  const titleEl = document.querySelector("#groupChatTitle");
  
  if (!windowEl) return;

  if (!currentGroupId) {
     windowEl.innerHTML = `<div class="chat-bubble system">Chat encerrado ou indisponível. Ele abre 1 semana antes do culto para quem está escalado.</div>`;
     if (banner) banner.style.display = "none";
     if (titleEl) titleEl.textContent = "Equipe Offline";
     return;
  }

  if (titleEl) titleEl.textContent = groupNames[currentGroupId] || coordName(currentGroupId);

  const allMsgs = getAll("next_group_messages", []).filter(m => m.groupId === currentGroupId);
  const orderedMsgs = allMsgs
  .map(m => ({ ...m, createdAt: Number(m.createdAt) || 0 })) // ← normaliza tipo
  .sort((a, b) => a.createdAt - b.createdAt);
  
  const pinnedMsgs = orderedMsgs.filter(m => m.isPinned);
  const latestPinned = pinnedMsgs.length > 0 ? pinnedMsgs[pinnedMsgs.length - 1] : null;
  
  const bannerText = document.querySelector("#pinnedMessageText");
  
  if (latestPinned && banner && bannerText) {
    banner.style.display = "block";
    bannerText.textContent = `${latestPinned.senderName}: "${latestPinned.text}"`;
  } else if (banner) {
    banner.style.display = "none";
  }

  const isLeader = canManage();

  windowEl.innerHTML = orderedMsgs.length ? orderedMsgs.map(msg => {
    const isMine = msg.senderId === currentUser.id;
    const pinBtn = isLeader ? `<span data-pin-msg="${msg.id}" style="cursor:pointer; font-size: 0.8rem; margin-left: 8px; opacity: 0.6;" title="Fixar/Desfixar Aviso">📌</span>` : '';
    
    return `
      <div class="chat-bubble ${isMine ? "young" : "leader"}" style="${msg.isPinned ? 'border: 2px solid var(--blue);' : ''}">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
          <strong>${isMine ? "Você" : escapeHtml(msg.senderName)} <span style="font-size:0.7rem; opacity:0.7; font-weight:normal;">(${roleLabels[msg.senderRole] || 'Servo'})</span></strong>
          ${pinBtn}
        </div>
        ${escapeHtml(msg.text)}
      </div>
    `;
  }).join("") : `<div class="chat-bubble system">Nenhuma mensagem neste grupo ainda. Mande um aviso!</div>`;

  scrollChatToBottom(windowEl);
}

function saveGroupMessage(text) {
  if (!text) return;
  saveItem("next_group_messages", {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    groupId: currentGroupId,
    senderId: currentUser.id,
    senderName: currentUser.name,
    senderRole: currentUser.role,
    text: text,
    isPinned: false,
    createdAt: Date.now()
  });
}

function togglePinMessage(msgId) {
  const msgs = getAll("next_group_messages", []);
  const msg = msgs.find(m => m.id === msgId);
  if (!msg) return;
  
  msgs.forEach(m => { if (m.groupId === msg.groupId) m.isPinned = false; });
  msg.isPinned = !msg.isPinned;
  
  saveItem("next_group_messages", msg);
  renderGroupChat();
}

function saveYoungMessage(text) {
  if (!chatTargetName || !chatTargetId) return;

  const isLeader = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
  const anonymous = isLeader ? false : (document.querySelector("#anonymousChat")?.checked || false);

  const leaderCanonicalName = isLeader
    ? (leaderNames.find(n => currentUser.name.toLowerCase().includes(n.toLowerCase())) || currentUser.name)
    : chatTargetName;
  const targetLeaderName = leaderCanonicalName;
  const targetUserId = isLeader ? chatTargetId : currentUser.id;

  saveItem("next_messages", {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    threadId: threadIdFor(targetLeaderName, targetUserId),
    leaderName: targetLeaderName,
    senderId: currentUser.id,
    senderName: currentUser.name,
    senderRole: currentUser.role,
    anonymous,
    text,
    createdAt: Date.now(),
  });
}

function renderRoleAdminOptions() {
  if (!canManage()) return;
  const users = getUsers();
  const selectEl = document.querySelector("#userToChangeRole");
  if (!selectEl) return;
  selectEl.innerHTML = users.filter(u => u.id !== currentUser.id)
    .map((user) => `<option value="${escapeHtml(user.id)}">${escapeHtml(user.name)} (${roleLabels[user.role] || "Jovem"})</option>`)
    .join("");
}

function changeUserRole(event) {
  event.preventDefault();
  if (!canManage()) return;
  const userId = document.querySelector("#userToChangeRole").value;
  const newRole = document.querySelector("#newUserRole").value;
  const user = getUsers().find((item) => item.id === userId);
  
  if (!user) return;

  if (userId === currentUser.id || !Object.hasOwnProperty.call(roleLabels,newRole)) return;
  saveItem("next_users", { ...user, role: newRole });
  document.querySelector("#roleChangeMessage").textContent = `Cargo de ${user.name} atualizado com sucesso!`;
  renderRoleAdminOptions();
}

function leaderIdFor(leaderName) {
  const allUsers = authApi?.getMockUsers?.() || [];
  const leader = allUsers.find(u =>
    u.name.toLowerCase() === leaderName.toLowerCase() ||
    leaderName.toLowerCase().includes(u.name.toLowerCase())
  );
  return leader ? leader.id : slug(leaderName); // fallback para nome caso não ache
}

function threadIdFor(leaderName, userId = currentUser.id) {
  return `chat:${userId}:${leaderIdFor(leaderName)}`;
}

function canSeeThread(message) {
  if (["lider", "pastor", "missionaria"].includes(currentUser.role)) {
    const canonical = leaderNames.find(n =>
      currentUser.name.toLowerCase().includes(n.toLowerCase())
    ) || currentUser.name;
    return message.leaderName === canonical || message.leaderName === currentUser.name;
  }
  return message.senderId === currentUser.id;
}

function messagesForYoungLeader(leaderName) {
  const threadId = threadIdFor(leaderName);
  return getMessages()
    .filter((message) => message.threadId === threadId)
    .sort((a, b) => a.createdAt - b.createdAt);
}

function senderLabel(message) {
  if (message.senderId === currentUser.id) return "Você";
  if (message.anonymous && canManageAll()) return `Anônimo (auditoria: ${message.senderName})`;
  if (message.anonymous) return "Anônimo";
  return message.senderName || message.leaderName || "Mensagem";
}

function groupedThreads() {
  const groups = new Map();
  getMessages()
    .filter(canSeeThread)
    .sort((a, b) => b.createdAt - a.createdAt)
    .forEach((message) => {
      if (!groups.has(message.threadId)) {
        groups.set(message.threadId, {
          threadId: message.threadId,
          leaderName: message.leaderName,
          latest: message,
          messages: [],
        });
      }
      groups.get(message.threadId).messages.push(message);
    });
  return [...groups.values()];
}

function threadParticipantLabel(thread) {
  const youthMessage = getMessages()
    .filter((message) => message.threadId === thread.threadId)
    .find((message) => !["lider", "pastor", "missionaria"].includes(message.senderRole));
  if (!youthMessage) return senderLabel(thread.latest);
  return senderLabel(youthMessage);
}

function renderLeaderInbox() {
  const threads = groupedThreads();
  const threadList = document.querySelector("#threadList");
  if (!selectedThreadId && threads[0]) selectedThreadId = threads[0].threadId;

  threadList.innerHTML = threads.length
    ? threads
        .map((thread) => {
          const participant = threadParticipantLabel(thread);
          return `
            <button class="leader-item ${thread.threadId === selectedThreadId ? "active" : ""}" type="button" data-thread="${thread.threadId}">
              <span class="leader-avatar">${escapeHtml(initials(participant))}</span>
              <span>
                <strong>${escapeHtml(participant)}</strong>
                <span>Para ${escapeHtml(thread.leaderName)} · ${thread.messages.length} msg</span>
              </span>
            </button>
          `;
        })
        .join("")
    : `<div class="chat-bubble system">Nenhuma mensagem recebida ainda.</div>`;

  renderSelectedThread();
}

function renderSelectedThread() {
  const threads = groupedThreads();
  const thread = threads.find((item) => item.threadId === selectedThreadId);
  const windowEl = document.querySelector("#leaderChatWindow");
  const title = document.querySelector("#threadTitle");
  const meta = document.querySelector("#threadMeta");

  if (!thread) {
    title.textContent = "Selecione uma conversa";
    meta.textContent = "0 mensagens";
    windowEl.innerHTML = `<div class="chat-bubble leader">As conversas dos jovens aparecem aqui.</div>`;
    return;
  }

  const orderedMessages = getMessages()
    .filter((message) => message.threadId === thread.threadId)
    .sort((a, b) => a.createdAt - b.createdAt);

  title.textContent = `Conversa com ${threadParticipantLabel(thread)}`;
  meta.textContent = `${orderedMessages.length} mensagens`;
  windowEl.innerHTML = orderedMessages
    .map((message) => {
      const isMine = message.senderId === currentUser.id;
      return `
        <div class="chat-bubble ${isMine ? "young" : "leader"}">
          <strong>${escapeHtml(senderLabel(message))}</strong><br>
          ${escapeHtml(message.text)}
        </div>
      `;
    })
    .join("");

  scrollChatToBottom(windowEl);
}

function saveLeaderReply(text) {
  const thread = groupedThreads().find((item) => item.threadId === selectedThreadId);
  if (!thread) return;

  saveItem("next_messages", {
    id: `msg_${Date.now()}`,
    threadId: thread.threadId,
    leaderName: thread.leaderName,
    senderId: currentUser.id,
    senderName: currentUser.name,
    senderRole: currentUser.role,
    anonymous: false,
    text,
    createdAt: Date.now(),
  });
}

