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

// ── Resumo das conversas: última mensagem e não lidas ──
// O que já foi lido fica guardado neste aparelho, conversa por conversa.
const CHAT_SEEN_KEY = `next_chat_seen:${currentUser?.id}`;
let openedThreadId = "";   // conversa que a pessoa abriu (a primeira da lista, aberta sozinha, não conta como lida)

function chatSeen() {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_SEEN_KEY));
    if (saved?.threads) return saved;
  } catch { /* recomeça */ }
  return { base: getLastSeenTimestamp(), threads: {} };   // base: última visita na versão anterior do app
}

function markThreadSeen(threadId) {
  const latest = Math.max(0, ...getMessages().filter(m => m.threadId === threadId).map(m => Number(m.createdAt) || 0));
  const seen = chatSeen();
  if (!latest || (seen.threads[threadId] || 0) >= latest) return;
  seen.threads[threadId] = latest;
  localStorage.setItem(CHAT_SEEN_KEY, JSON.stringify(seen));
  updateUnreadBadge();
}

// Conversa aberta pela pessoa e visível na tela agora.
function isReading(threadId, viewId) {
  const view = document.getElementById(viewId);
  return openedThreadId === threadId && document.visibilityState === "visible" && view?.classList.contains("active")
    && (!isMobileView() || view.querySelector(".chat-layout")?.classList.contains("mobile-chat-open"));
}

function threadSummaries() {
  const threads = new Map();
  for (const message of getMessages()) {
    if (!canSeeThread(message)) continue;
    const at = Number(message.createdAt) || 0;
    let t = threads.get(message.threadId);
    if (!t) threads.set(message.threadId, t = { threadId: message.threadId, ...threadParts(message.threadId), latest: message, at, myLast: 0, received: [], count: 0 });
    if (at > t.at) { t.latest = message; t.at = at; }
    t.count++;
    if (message.senderId === currentUser.id) t.myLast = Math.max(t.myLast, at); else t.received.push(at);
  }
  const seen = chatSeen();
  // Quem respondeu já leu o que veio antes.
  threads.forEach(t => {
    const readUntil = Math.max(seen.base, seen.threads[t.threadId] || 0, t.myLast);
    t.unread = t.received.filter(at => at > readUntil).length;
  });
  return threads;
}

function chatTime(at) {
  const d = new Date(at);
  return isoLocal(d) === todayIso()
    ? d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

// Linha da lista: nome, começo da última mensagem, horário e quantas não foram lidas.
function chatItemHtml({ attrs, avatar, name, active, summary }) {
  const unread = summary?.unread || 0;
  const preview = summary ? `${summary.latest.senderId === currentUser.id ? "Você: " : ""}${String(summary.latest.text || "").slice(0, 80)}` : "";
  return `
    <button class="leader-item ${active ? "active" : ""} ${unread ? "unread" : ""}" type="button" ${attrs}>
      ${avatar}
      <span class="chat-item-main">
        <strong>${escapeHtml(name)}</strong>
        ${preview ? `<span class="chat-item-preview">${escapeHtml(preview)}</span>` : ""}
      </span>
      ${summary ? `<span class="chat-item-side">
        <span>${chatTime(summary.at)}</span>
        ${unread ? `<b class="chat-unread" aria-label="${unread} ${unread === 1 ? "mensagem não lida" : "mensagens não lidas"}">${unread > 9 ? "9+" : unread}</b>` : ""}
      </span>` : ""}
    </button>`;
}

// Mais recentes primeiro; quem ainda não tem conversa vem depois, em ordem alfabética.
function byRecentChat(summaryOf) {
  return (a, b) => (summaryOf(b)?.at || 0) - (summaryOf(a)?.at || 0) || a.name.localeCompare(b.name, "pt-BR");
}

const anonymousMode = () => !LEADER_ROLES.includes(currentUser.role) && Boolean(document.querySelector("#anonymousChat")?.checked);

// Abre a conversa com a pessoa. O jovem pode ter duas com o mesmo líder (com nome e anônima):
// abre a que tem mensagem não lida ou, se não houver, a mais recente.
function selectChatTarget(id, name) {
  chatTargetId = id;
  chatTargetName = name;
  const toggle = document.querySelector("#anonymousChat");
  if (LEADER_ROLES.includes(currentUser.role) || !toggle) return;
  const threads = threadSummaries();
  const named = threads.get(chatThreadId(currentUser.id, id));
  const anon = threads.get(chatThreadId(currentUser.id, id, true));
  const score = t => (t ? (t.unread ? 1e15 : 0) + t.at : 0);
  toggle.checked = score(anon) > score(named);
}

function currentChatThreadId() {
  return LEADER_ROLES.includes(currentUser.role)
    ? chatThreadId(chatTargetId, currentUser.id)
    : chatThreadId(currentUser.id, chatTargetId, anonymousMode());
}

function renderChatContacts() {
  const listEl = document.querySelector("#leaderList");
  if (!listEl) return;

  const isLeader = LEADER_ROLES.includes(currentUser.role);

  document.querySelector("#chatListEyebrow").textContent = isLeader ? "Conversas" : "Escolha alguém";
  document.querySelector("#chatListTitle").textContent = isLeader ? "Jovens do Next" : "Líderes disponíveis";

  const threads = threadSummaries();
  const summaryOf = person => {
    if (isLeader) return threads.get(chatThreadId(person.id, currentUser.id));
    const both = [false, true].map(anon => threads.get(chatThreadId(currentUser.id, person.id, anon))).filter(Boolean);
    if (!both.length) return undefined;
    const last = both.sort((a, b) => b.at - a.at)[0];
    return { ...last, unread: both.reduce((sum, t) => sum + t.unread, 0) };
  };
  const people = (isLeader ? getUsers().filter(u => u.role === "jovem") : chatLeaders())
    .filter(p => p.name.toLowerCase().includes(chatSearchTerm))
    .sort(byRecentChat(summaryOf));

  if (people.length && (isLeader ? !chatTargetId : !people.some(p => p.id === chatTargetId))) {
    selectChatTarget(people[0].id, people[0].name);
  }

  listEl.innerHTML = people.map(person => chatItemHtml({
    attrs: `data-chat-target="true" data-chat-name="${escapeHtml(person.name)}" data-chat-id="${escapeHtml(person.id)}"`,
    avatar: isLeader ? `<span class="leader-avatar">${escapeHtml(getProfileInitials(person.name))}</span>` : leaderAvatarHtml(person),
    name: person.name,
    active: person.id === chatTargetId,
    summary: summaryOf(person),
  })).join("") || `<p class="safety-note">Nenhum contato encontrado.</p>`;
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
  if (anonToggle) anonToggle.hidden = isLeader;

  const threadId = currentChatThreadId();
  const anonymous = anonymousMode();
  const input = document.querySelector("#chatInput");
  if (input) input.placeholder = anonymous ? "Mensagem anônima" : "Digite uma mensagem";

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
       const photo = leaderPhotoFor(chatLeaders().find(l => l.id === chatTargetId));
       chatAvatar.innerHTML = photo ? `<img src="${escapeHtml(photo)}" alt="" />` : escapeHtml(initials(chatTargetName));
       chatAvatar.classList.toggle("has-photo", Boolean(photo));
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
    : `<div class="chat-bubble system">${anonymous
      ? "Conversa anônima: o líder não vê o seu nome, e ela fica separada da conversa com o seu nome."
      : "Inicie a conversa enviando uma mensagem."}</div>`;

  scrollChatToBottom(chatWindow);
  if (isReading(threadId, "conversa")) markThreadSeen(threadId);
}

let currentGroupId = "Geral";
const groupNames = {
  "Geral": "Geral (Todos os Servos)",
  "Servo": "Equipe de Suporte",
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
    const pinBtn = isLeader ? `<button type="button" class="pin-btn" data-pin-msg="${escapeHtml(msg.id)}" aria-pressed="${!!msg.isPinned}">📌 ${msg.isPinned ? "Desafixar" : "Fixar"}</button>` : '';
    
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
  return saveItem("next_group_messages", {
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

// Um aviso fixado por grupo: fixar outro solta o anterior; tocar no fixado desafixa.
async function togglePinMessage(msgId) {
  const msgs = getAll("next_group_messages", []);
  const msg = msgs.find(m => m.id === msgId);
  if (!msg) return;
  const changes = msgs.filter(m => m.id !== msgId && m.groupId === msg.groupId && m.isPinned)
    .map(m => ({ id: m.id, isPinned: false }));
  changes.push({ id: msg.id, isPinned: !msg.isPinned });
  const saving = Promise.all(changes.map(change => saveItem("next_group_messages", change)));
  renderGroupChat();
  if ((await saving).includes(null)) renderGroupChat();
}

function saveYoungMessage(text) {
  if (!chatTargetName || !chatTargetId) return;

  const isLeader = ["lider", "pastor", "missionaria", "admin"].includes(currentUser.role);
  const anonymous = anonymousMode();

  const leaderId = isLeader ? currentUser.id : chatTargetId;
  const youthId = isLeader ? chatTargetId : currentUser.id;

  return saveItem("next_messages", {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    threadId: chatThreadId(youthId, leaderId, anonymous),
    leaderId,
    leaderName: isLeader ? currentUser.name : chatTargetName,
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

async function changeUserRole(event) {
  event.preventDefault();
  if (!canManage()) return;
  const userId = document.querySelector("#userToChangeRole").value;
  const newRole = document.querySelector("#newUserRole").value;
  const user = getUsers().find((item) => item.id === userId);
  
  if (!user) return;

  if (userId === currentUser.id || !Object.hasOwnProperty.call(roleLabels,newRole)) return;
  const message = document.querySelector("#roleChangeMessage");
  if (!(await submitWrite(event.currentTarget, message, () => saveItem("next_users", { ...user, role: newRole })))) return;
  message.textContent = `Cargo de ${user.name} atualizado com sucesso!`;
  renderRoleAdminOptions();
}

// Conversa jovem ↔ líder: chat:<id do jovem>:<id do líder>. O servidor libera a leitura por esses ids.
// A anônima fica à parte: para o jovem termina em ":anon"; o líder recebe um código no lugar do jovem.
function chatThreadId(youthId, leaderId, anonymous = false) {
  return `chat:${youthId}:${leaderId}${anonymous ? ":anon" : ""}`;
}

function threadParts(threadId) {
  const [, youthId = "", leaderId = "", mode = ""] = String(threadId || "").split(":");
  return { youthId, leaderId, anonymous: mode === "anon" || youthId.startsWith("anon_") };
}

function canSeeThread(message) {
  const { youthId, leaderId } = threadParts(message.threadId);
  return LEADER_ROLES.includes(currentUser.role) ? leaderId === currentUser.id : youthId === currentUser.id;
}

// Nome de quem escreveu como anônimo: só Pastor, Missionária e Admin (o servidor não envia aos demais).
function anonymousAuthor(record) {
  if (!canManageAll()) return "";
  return dbApi.anonName(record.senderId) || (String(record.senderId).startsWith("anon_") ? "" : record.senderName) || "";
}

function senderLabel(message) {
  if (message.senderId === currentUser.id) return "Você";
  if (message.anonymous) {
    const author = anonymousAuthor(message);
    return author ? `Anônimo (auditoria: ${author})` : "Anônimo";
  }
  return message.senderName || message.leaderName || "Mensagem";
}

function groupedThreads() {
  return [...threadSummaries().values()].sort((a, b) => b.at - a.at);
}

// Cada anônimo tem um código curto para o líder distinguir uma conversa da outra.
function threadParticipantLabel(thread) {
  if (thread.anonymous) return `Anônimo ${thread.youthId.slice(-4).toUpperCase()}`;
  return getUsers().find(u => u.id === thread.youthId)?.name
    || getMessages().find(m => m.threadId === thread.threadId && m.senderId === thread.youthId)?.senderName || "Jovem";
}

function renderLeaderInbox() {
  const threads = groupedThreads();
  const threadList = document.querySelector("#threadList");
  if (!threadList) return;
  if (!selectedThreadId && threads[0]) selectedThreadId = threads[0].threadId;

  threadList.innerHTML = threads.map(thread => {
    const name = threadParticipantLabel(thread);
    return chatItemHtml({
      attrs: `data-thread="${escapeHtml(thread.threadId)}"`,
      avatar: `<span class="leader-avatar">${thread.anonymous ? "?" : escapeHtml(initials(name))}</span>`,
      name,
      active: thread.threadId === selectedThreadId,
      summary: thread,
    });
  }).join("") || `<div class="chat-bubble system">Nenhuma mensagem recebida ainda.</div>`;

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
  meta.textContent = `${orderedMessages.length} ${orderedMessages.length === 1 ? "mensagem" : "mensagens"}`;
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
  if (isReading(thread.threadId, "mensagens")) markThreadSeen(thread.threadId);
}

function saveLeaderReply(text) {
  const thread = groupedThreads().find((item) => item.threadId === selectedThreadId);
  if (!thread) return;

  return saveItem("next_messages", {
    id: `msg_${Date.now()}`,
    threadId: thread.threadId,
    leaderName: currentUser.name,
    senderId: currentUser.id,
    senderName: currentUser.name,
    senderRole: currentUser.role,
    anonymous: false,
    text,
    createdAt: Date.now(),
  });
}

