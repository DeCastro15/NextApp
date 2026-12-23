// Next · ligação dos eventos da interface (bindEvents)
// Arquivo carregado por next.html; a ordem dos <script> importa.

function bindEvents() {
  navButtons.forEach((button) => button.addEventListener("click", () => setView(button.dataset.target)));

  const closeMenu = () => { toggleMenu(false); document.getElementById('menuToggle').focus(); };
  document.getElementById('menuToggle').addEventListener('click', () => toggleMenu(!document.body.classList.contains('menu-open')));
  document.getElementById('backdrop').addEventListener('click', closeMenu);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('menu-open')) closeMenu();
  });
  window.matchMedia('(max-width:980px)').addListener(() => toggleMenu(false));
  toggleMenu(false);

  document.querySelectorAll("[data-content-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll("[data-content-tab]").forEach((button) => button.classList.toggle("active", button === tab));
      document.querySelectorAll(".content-grid").forEach((grid) => grid.classList.toggle("active", grid.id === tab.dataset.contentTab));
    });
  });

  document.querySelector("#contentType")?.addEventListener("change", updateContentFormFields);
  document.querySelector("#contentManageForm")?.addEventListener("submit", saveContentItem);
  document.querySelector("#contentCancelBtn")?.addEventListener("click", () => resetContentForm());

  document.querySelector("#groupList")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-group-target]");
    if (!btn) return;
    currentGroupId = btn.dataset.groupTarget;
    renderGroupList();
    renderGroupChat();
  });

  document.querySelector("#groupChatForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.querySelector("#groupChatInput");
    const text = input.value.trim();
    const sending = saveGroupMessage(text);
    input.value = "";
    keepTextOnFailure(sending, input, text);
    renderGroupChat();
    scrollChatToBottom(document.querySelector("#groupChatWindow"), true);
  });

  document.querySelector("#groupChatWindow")?.addEventListener("click", (e) => {
    const pinBtn = e.target.closest("[data-pin-msg]");
    if (!pinBtn || !canManage()) return;
    togglePinMessage(pinBtn.dataset.pinMsg);
  });

  document.querySelector("#scaleDeptSelect")?.addEventListener("change", () => { fillScaleDates(); renderDynamicScaleFields(); });
  document.querySelector("#scaleMonthSelect")?.addEventListener("change", () => { fillScaleDates(); renderDynamicScaleFields(); });
  document.querySelector("#scaleEventSelect")?.addEventListener("change", renderDynamicScaleFields);
  document.querySelector("#scaleSortSelect")?.addEventListener("change", renderDynamicScaleFields);
  document.querySelector("#saveScaleBtn")?.addEventListener("click", saveScaleFromEditor);
  document.querySelector("#deleteScaleBtn")?.addEventListener("click", deleteScaleFromEditor);
  document.querySelector("#exportMonthPngBtn")?.addEventListener("click", exportMonthPng);

  const appReason = document.querySelector("#appReason");
  const qGroup2 = document.querySelector("#qGroup2");
  const qGroup3 = document.querySelector("#qGroup3");
  const switchBap = document.querySelector("#switchBaptized");
  const switchFund = document.querySelector("#switchFundamentals");
  const submitAppBtn = document.querySelector("#submitApplicationBtn");

  appReason?.addEventListener("input", () => {
    const filled = appReason.value.trim().length > 2;

    // Passo 1 → resposta preenchida: mostra pergunta do batismo
    if (filled) { qGroup2.style.display = "grid"; qGroup2.classList.add("qgroup-visible"); }
    else { qGroup2.style.display = "none"; qGroup2.classList.remove("qgroup-visible"); }


    // Passo 2 → batismo respondido: mostra pergunta dos fundamentos
    const batismoRespondido = filled && switchBap.getAttribute("aria-checked") !== "false";
    if (batismoRespondido) { qGroup3.style.display = "grid"; qGroup3.classList.add("qgroup-visible"); }
    else { qGroup3.style.display = "none"; qGroup3.classList.remove("qgroup-visible"); }

    // Passo 3 → botão só aparece depois do batismo (fundamentos é opcional)
    submitAppBtn.style.display = filled ? "block" : "none";
  });

  switchBap?.addEventListener("click", () => {
    const isChecked = switchBap.getAttribute("aria-checked") === "true";
    switchBap.setAttribute("aria-checked", isChecked ? "false" : "true");

    // Ao responder o batismo, revela os fundamentos da fé
    const filled = appReason.value.trim().length > 2;
    if (filled) { qGroup3.style.display = "grid"; qGroup3.classList.add("qgroup-visible"); }
    else { qGroup3.style.display = "none"; qGroup3.classList.remove("qgroup-visible"); }
    submitAppBtn.style.display = filled ? "block" : "none";
  });

  switchFund?.addEventListener("click", () => {
    const isChecked = switchFund.getAttribute("aria-checked") === "true";
    switchFund.setAttribute("aria-checked", isChecked ? "false" : "true");
  });

  // 1. Envio da Inscrição pelo Jovem
  document.querySelector("#applicationForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    const targetTeam=elNext('appDept').value;
    if(!hasServingAccess()||servantCoordIds(personNext(currentUser.id)).includes(targetTeam)||
      getAll('next_applications',[]).some(a=>a.userId===currentUser.id&&a.dept===targetTeam&&a.status==='pending')){
       elNext('appMessage').textContent='Confira se você já tem vínculo ou inscrição pendente nessa equipe.';return;
    }
    const form = e.currentTarget;
    const message = document.querySelector("#appMessage");
    const saved = await submitWrite(form, message, () => saveItem("next_applications", {
      id: `app_${Date.now()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userAge: currentUser.age ? `${currentUser.age} anos` : "Idade não informada",
      dept: document.querySelector("#appDept").value,
      reason: appReason.value.trim(),
      isBaptized: switchBap.getAttribute("aria-checked") === "true" ? "Sim" : "Não",
      hasFundamentals: switchFund.getAttribute("aria-checked") === "true" ? "Sim" : "Não",
      status: "pending", // Status inicial para cair na caixa da liderança
      createdAt: Date.now()
    }));
    if (!saved) return;

    message.textContent = "Sua inscrição foi enviada com sucesso para a liderança!";
    form.reset();
    switchBap.setAttribute("aria-checked", "false");
    switchFund.setAttribute("aria-checked", "false");
    qGroup2.style.display = "none";
    qGroup3.style.display = "none";
    submitAppBtn.style.display = "none";
  });

  // 2. Painel da Liderança: Decidir o que fazer com a Inscrição
  document.querySelector("#applicationsAdminList")?.addEventListener("click", (e) => {
    const approveBtn = e.target.closest(".btn-approve-app");
    const discussBtn = e.target.closest(".btn-discuss-app");

    if (approveBtn) {
      const appId = approveBtn.dataset.appId;
      const apps = getAll("next_applications", []);
      const appObj = apps.find(a => a.id === appId);
      if (!appObj || appObj.status!=='pending' || !canEditCoordination(appObj.dept)) return;

      const user = getUsers().find(u => u.id === appObj.userId);
      if (user) {
        // Atualiza o jovem adicionando o novo setor e a permissão de servo
        const types = user.servoType || [];
        if (!types.includes(appObj.dept)) types.push(appObj.dept);
        if(appObj.status!=='pending'||!changeTeams(user.id,types,true))return;
      }
      
      // Marca a inscrição como resolvida para sumir da tela
      appObj.status = "resolved";
      saveItem("next_applications", appObj);
      renderApplicationsList();
      renderServoOptions(); // Atualiza as outras caixinhas de gestão
      toast(`${appObj.userName} adicionado à equipe de ${coordName(appObj.dept)}! ✓`, 'success');
    }

    if (discussBtn) {
      const appId = discussBtn.dataset.appId;
      const apps = getAll("next_applications", []);
      const appObj = apps.find(a => a.id === appId);
      if (!appObj || appObj.status!=='pending' || !canEditCoordination(appObj.dept)) return;

      // Cria a mensagem automática em nome do líder logado para o jovem
      saveItem("next_messages", {
        id: `msg_${Date.now()}`,
        threadId: chatThreadId(appObj.userId, currentUser.id),
        leaderId: currentUser.id,
        leaderName: currentUser.name,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        anonymous: false,
        text: `Olá, ${appObj.userName}! Vi a sua inscrição para servir na equipe de ${coordName(appObj.dept)}. Gostaria de marcar uma conversa rápida com você para alinharmos os próximos passos. Quando você tem disponibilidade?`,
        createdAt: Date.now(),
      });

      // Marca como resolvida para sumir da tela de pendências
      appObj.status = "resolved";
      saveItem("next_applications", appObj);
      renderApplicationsList();
      toast(`Mensagem enviada para ${appObj.userName}! Veja na aba Mensagens.`, 'info');
    }
  });

  const logoutBtn = document.querySelector("#logoutBtn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
    showConfirm(
      'Tem certeza que deseja sair da sua conta?',
      () => NextAuth.logout()
    );
    });
  }

  const themeBtn  = document.querySelector("#themeToggleBtn");
  const themeText = document.querySelector("#themeToggleText");

  function applyTheme(dark) {
    document.body.classList.toggle("dark-mode", dark);
    if (themeBtn) {
      themeBtn.setAttribute("aria-checked", dark ? "true" : "false");
    }
    if (themeText) {
      themeText.textContent = dark ? "☀️ Claro" : "🌙 Escuro";
    }
    localStorage.setItem("next_theme", dark ? "dark" : "light");
  }

  applyTheme(localStorage.getItem("next_theme") === "dark");

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const isDark = themeBtn.getAttribute("aria-checked") !== "true";
      applyTheme(isDark);
    });
  }

  const shopImageInput = document.querySelector("#shopProductImage");
  if (shopImageInput) {
    shopImageInput.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (!file) {
        shopProductImageData = "";
        return;
      }
      const reader = new FileReader();
      reader.addEventListener("load", () => {
        shopProductImageData = String(reader.result);
      });
      reader.readAsDataURL(file);
    });
  }

  [["#agendaPrevMonth", -1], ["#agendaNextMonth", 1]].forEach(([id, step]) => {
    document.querySelector(id)?.addEventListener("click", () => {
      const month = agendaMonthStart();
      showAgendaMonth(new Date(month.getFullYear(), month.getMonth() + step, 1));
    });
  });

  const agendaFilter = document.querySelector("#agendaFilter");
  if (agendaFilter) {
    agendaFilter.addEventListener("change", (event) => {
      currentAgendaFilter = event.target.value;
      renderCalendar();
    });
  }

  const roleForm = document.querySelector("#roleChangeForm");
  if (roleForm) roleForm.addEventListener("submit", changeUserRole);

  document.querySelector("#agendaDetail")?.addEventListener("click", (event) => {
    const deleteBtn = event.target.closest("#deleteEventBtn");
    if (!deleteBtn || !canManage()) return;

    const eventId = deleteBtn.dataset.eventId;
    showConfirm(
      'Remover este evento do cronograma?',
      () => { NextDB.remove("next_events", eventId); renderCalendar(); }
    );
  });

  document.querySelector("#cultStatusOptions")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-stage]");
    if (!button || !canManage()) return;
    setValue("next_cult_status", button.dataset.stage);
    renderCultStatus();
  });
  
  document.querySelector("#chatSearchInput")?.addEventListener("input", (event) => {
    chatSearchTerm = event.target.value.toLowerCase();
    renderChatContacts();
  });

  document.querySelector("#leaderList")?.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-chat-target]");
    if (!btn) return;
    chatTargetName = btn.dataset.chatName;
    chatTargetId = btn.dataset.chatId;
    renderChatContacts();
    renderYoungChat();
    const layout = document.querySelector("#conversa .chat-layout");
    const head   = document.querySelector("#conversa .chat-head");
    ensureChatBackBtn(head, layout);
    openMobileChat(layout);
  });

  document.querySelector("#chatForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.querySelector("#chatInput");
    const text = input.value.trim();
    if (!text) return;
    const sending = saveYoungMessage(text);
    input.value = "";
    keepTextOnFailure(sending, input, text);
    renderYoungChat();
    scrollChatToBottom(document.querySelector("#chatWindow"), true);
  });

  document.querySelector("#threadList")?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-thread]");
    if (!button) return;
    selectedThreadId = button.dataset.thread;
    renderLeaderInbox();
    const layout = document.querySelector("#mensagens .chat-layout");
    const head   = document.querySelector("#mensagens .chat-head");
    ensureChatBackBtn(head, layout);
    openMobileChat(layout);
  });

  document.querySelector("#leaderReplyForm")?.addEventListener("submit", (event) => {
    event.preventDefault();
    const input = document.querySelector("#leaderReplyInput");
    const text = input.value.trim();
    if (!text) return;
    const sending = saveLeaderReply(text);
    input.value = "";
    keepTextOnFailure(sending, input, text);
    renderLeaderInbox();
    scrollChatToBottom(document.querySelector("#leaderChatWindow"), true);
  });

  document.querySelector("#agendaList")?.addEventListener("click", (event) => {
    const agendaCard = event.target.closest("[data-agenda-index]");
    if (!agendaCard) return;
    selectAgendaItem(Number(agendaCard.dataset.agendaIndex));
  });

  document.querySelector("#calendarStrip")?.addEventListener("click", (event) => {
    const dayChip = event.target.closest("[data-day]");
    if (!dayChip) return;
    const index = _lastFilteredEvents
      .findIndex((item) => String(item.date) === dayChip.dataset.day);
    if (index >= 0) {
      selectAgendaItem(index);
      return;
    }
    document.querySelectorAll(".day-chip").forEach((chip) => chip.classList.toggle("active", chip === dayChip));
    document.querySelectorAll(".agenda-card").forEach((card) => card.classList.remove("active"));
    document.querySelector("#agendaDetail").innerHTML = `
      <p class="eyebrow">Dia ${dayChip.dataset.day}</p>
      <h3>Nenhum evento marcado</h3>
      <p>Quando a liderança adicionar algo para esse dia, os detalhes aparecem aqui.</p>
    `;
  });

  document.querySelector("#profilePhoto")?.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      profilePhotoData = String(reader.result);
      applyProfile({
        ...getProfileFromStorage(),
        photo: profilePhotoData,
        name: document.querySelector("#profileName").value.trim() || currentUser.name,
        age: document.querySelector("#profileAge").value,
    
      });
    });
    reader.readAsDataURL(file);
  });
  
  const shopForm = document.querySelector("#shopManageForm");
  const shopImageHint = document.querySelector("#shopProductImageHint");

  if (shopForm) {
    shopForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!canManageShop()) return;
      const id = document.querySelector("#shopProductId").value;
      const title = document.querySelector("#shopProductTitle").value.trim();
      const price = document.querySelector("#shopProductPrice").value.trim();
      const quantity = parseInt(document.querySelector("#shopProductQuantity").value) || 0;
      const text = document.querySelector("#shopProductText").value.trim();

      let finalImage = shopProductImageData;
      if (id && !finalImage) {
        const existingProduct = getProducts().find(p => p.id === id);
        if (existingProduct && existingProduct.image) {
          finalImage = existingProduct.image;
        }
      }

      const message = document.querySelector("#shopAdminMessage");
      const saved = await submitWrite(shopForm, message, () => saveItem("next_products", {
        id: id || `prod_${Date.now()}`,
        title,
        price,
        quantity,
        image: finalImage,
        text,
        available: true
      }));
      if (!saved) return;

      message.textContent = id ? "Produto atualizado com sucesso!" : "Produto cadastrado com sucesso!";

      shopForm.reset();
      shopProductImageData = "";
      if (shopImageHint) shopImageHint.style.display = "none";
      document.querySelector("#shopProductId").value = "";
      document.querySelector("#shopFormTitle").textContent = "Adicionar Produto";
      document.querySelector("#shopCancelBtn").style.display = "none";
      renderShop();
    });

    document.querySelector("#shopCancelBtn").addEventListener("click", () => {
      shopForm.reset();
      shopProductImageData = "";
      if (shopImageHint) shopImageHint.style.display = "none";
      document.querySelector("#shopProductId").value = "";
      document.querySelector("#shopFormTitle").textContent = "Adicionar Produto";
      document.querySelector("#shopCancelBtn").style.display = "none";
      document.querySelector("#shopAdminMessage").textContent = "";
    });
  }

  const shopGridEl = document.querySelector("#shopGrid");
  if (shopGridEl) {
    shopGridEl.addEventListener("click", (event) => {
      if (!canManageShop()) return;
      const editBtn = event.target.closest("[data-edit-product]");
      const deleteBtn = event.target.closest("[data-delete-product]");

      if (editBtn) {
        const prodId = editBtn.dataset.editProduct;
        const product = getProducts().find(p => p.id === prodId);
        if (product) {
          document.querySelector("#shopProductId").value = product.id;
          document.querySelector("#shopProductTitle").value = product.title || "";
          document.querySelector("#shopProductPrice").value = product.price || "";
          document.querySelector("#shopProductQuantity").value = product.quantity ?? 0;
          document.querySelector("#shopProductText").value = product.text || "";
          
          document.querySelector("#shopProductImage").value = "";
          shopProductImageData = "";
          if (shopImageHint) shopImageHint.style.display = product.image ? "block" : "none";
          
          document.querySelector("#shopFormTitle").textContent = "Editar Produto";
          document.querySelector("#shopCancelBtn").style.display = "inline-block";
          document.querySelector("#shopAdminPanel").scrollIntoView({ behavior: 'smooth' });
        }
      }

      if (deleteBtn) {
        const prodId = deleteBtn.dataset.deleteProduct;
        showConfirm(
          'Remover este produto definitivamente?',
          () => { NextDB.remove("next_products", prodId); renderShop(); }
        );
      }
    });
  }

  // ---- File input: mostra nome do arquivo escolhido ----
  document.querySelectorAll('input[type="file"].file-input-hidden').forEach(input => {
    input.addEventListener('change', () => {
      const display = document.getElementById(input.id + 'Name');
      if (display) {
        display.textContent = input.files[0]?.name || 'Nenhum arquivo selecionado';
      }
    });
  });

  const profileForm = document.querySelector("#profileForm");
  if (profileForm) profileForm.addEventListener("submit", saveProfile);

  const prayerForm = document.querySelector("#prayerForm");
  if (prayerForm) prayerForm.addEventListener("submit", savePrayer);

  const postForm = document.querySelector("#postForm");
  if (postForm) postForm.addEventListener("submit", savePost);

  const eventForm = document.querySelector("#eventForm");
  if (eventForm) eventForm.addEventListener("submit", saveEvent);

  const servoForm = document.querySelector("#servoForm");
  if (servoForm) servoForm.addEventListener("submit", giveServoRole);

  // Resposta ao pedido de oração
  const prayerAdminList = document.querySelector("#prayerAdminList");
  if (prayerAdminList) {
    prayerAdminList.addEventListener("click", (event) => {
      if (!canManage()) return;
    const btn = event.target.closest("[data-reply-prayer]");
      if (!btn) return;
      const prayerId = btn.dataset.replyPrayer;
      const input = document.querySelector(`#reply-${prayerId}`);
      const replyText = input?.value?.trim();
      if (!replyText) return;

      const prayers = getAll("next_prayers", []);
      const prayer = prayers.find(p => p.id === prayerId);
      if (!prayer) return;

      saveItem("next_prayers", { ...prayer, reply: replyText, repliedBy: currentUser.name, repliedById: currentUser.id, repliedAt: Date.now() });

      input.value = "";
      renderPrayerAdminList();
    });
  }

  // Confirmação semanal de célula pelo líder
  document.querySelector("#cellWeekPanel")?.addEventListener("click", (e) => {
    if (!canManage()) return;
    const btn = e.target.closest(".btn-confirm-cell-week");
    if (!btn) return;
    const cellId = btn.dataset.cellId;
    const cells = window.NEXT_CELLS || [];
    const cell = cells.find(c => c.id === cellId);
    if (!cell) return;
    confirmCellWeek(cellId);
    renderCellWeekPanel();
    toast(`Célula ${cell.name} confirmada! Próximo encontro desbloqueado. 🙌`, 'success');
  });

  // Célula: confirmar presença / entrar em contato
  document.querySelector("#cellPendingAdminList")?.addEventListener("click", (e) => {
    if (!canManage()) return;
    const confirmBtn = e.target.closest(".btn-confirm-cell");
    const contactBtn = e.target.closest(".btn-contact-cell");

    if (confirmBtn) {
      const interestId = confirmBtn.dataset.interestId;
      const userName   = confirmBtn.dataset.userName;
      const interests  = dbApi?.getAll("next_cell_interests") || [];
      const item       = interests.find(i => i.id === interestId);
      if (!item||item.status!=="pending") return;
      item.status = "confirmed";
      dbApi?.save("next_cell_interests", item);

      // Marca o jovem como membro de célula
      const user = getUsers().find(u => u.id === item.userId);
      if (user) {
        savePersonal(user.id,{hasCell:true,cellId:item.cellId,cellName:item.cellName});
      }

      renderCellPendingList();
      toast(`${userName} confirmado(a) na ${item.cellName}! ✓`, 'success');
    }

    if (contactBtn) {
      const userId   = contactBtn.dataset.userId;
      const userName = contactBtn.dataset.userName;
      const interestId = contactBtn.dataset.interestId;
      const interests  = dbApi?.getAll("next_cell_interests") || [];
      const item       = interests.find(i => i.id === interestId);

      // Envia mensagem automática para o jovem
      saveItem("next_messages", {
        id: `msg_${Date.now()}`,
        threadId: chatThreadId(userId, currentUser.id),
        leaderId: currentUser.id,
        leaderName: currentUser.name,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderRole: currentUser.role,
        anonymous: false,
        text: `Oi, ${userName}! Vi que você demonstrou interesse na ${item?.cellName || "célula"}. Que ótimo! Quer que eu te passe mais detalhes sobre como funciona? Estou aqui para te ajudar. 🙌`,
        createdAt: Date.now(),
      });

      if (item) {
        item.status = "contacted";
        dbApi?.save("next_cell_interests", item);
      }

      renderCellPendingList();
      toast(`Mensagem enviada para ${userName}! Acompanhe pela aba Mensagens.`, 'info');
    }
  });
  bindBREvents();
  bindChecklistEvents();
  bindExportScala();
}

