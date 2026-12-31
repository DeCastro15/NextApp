// Next · inicialização (boot) — sempre o último arquivo
// Arquivo carregado por next.html; a ordem dos <script> importa.

async function boot() {
  // Sem sessão válida no Supabase, volta para o login.
  if (supabaseClient) {
    const { data } = await supabaseClient.auth.getSession();
    if (!data.session || data.session.user.id !== currentUser.id) return authApi.logout();
  }
  // Outra aba pode alterar a sessão ou o acesso enquanto um painel está aberto.
  window.addEventListener('storage', e => {
    if (e.key === 'next_session') {
      if (authApi.currentUser()?.id !== currentUser.id) location.reload();
      return;
    }
    if(e.key==='next_servo_files')renderNotices();
    if (e.key === 'next_coordinations' || e.key === 'next_users') {
      const rights = raw => {
        const rows = JSON.parse(raw || '[]');
        if (e.key === 'next_coordinations') return rows.filter(c => c.coordinatorIds?.includes(currentUser.id)).map(c=>c.id).sort();
        const u = rows.find(item => item.id === currentUser.id);
        return [u?.role,u?.ministryAccess,u?.hasServo,u?.servoType];
      };
      if (JSON.stringify(rights(e.oldValue)) !== JSON.stringify(rights(e.newValue))) location.reload();
    }
  });
  // Sanitiza chaves do localStorage que possam estar corrompidas
  const guardedKeys = ['next_posts','next_playlists','next_planos','next_events',
    'next_products','next_prayers','next_messages','next_group_messages','next_scales','next_servo_files','next_servo_reports','next_coordinations'];
  guardedKeys.forEach(key => {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) JSON.parse(raw); // lança se corrompido
    } catch {
      console.warn('[boot] Dado corrompido removido:', key);
      localStorage.removeItem(key);
    }
  });

  try {
    await dbApi?.syncFromCloud?.();
  } catch (error) {
    console.warn("Falha ao sincronizar dados da nuvem:", error);
  }

  migrateRecords();
  const account = getUsers().find(u => u.id === currentUser.id);
  if (account) {
    Object.assign(currentUser,account);
    // Corrige cadastros que receberam o texto do campo Cargo nas versões anteriores.
    const raw = account.role || currentUser.role;
    const role = Object.keys(roleLabels).find(k => k === raw || roleLabels[k] === raw) || 'jovem';
    if (raw !== role) saveItem('next_users', {id:account.id, role});
    const state = {role, hasServo: !!account.hasServo, servoType:account.servoType || []};
    Object.assign(currentUser,state);
    authApi.updateSession(state);
  }
  setupSessionUi();
  initOfflineDetector();
  maybeShowWelcome();
  setupPermissions();
  bindEvents();

  const renders = [renderNotices,
    renderGroupList, renderGroupChat, renderChecklist,
    renderFeed, renderHeroNext, renderDailyVerse, renderBirthdays, renderCallReminder, renderCellsBrief,
    renderCalendar, renderContent, renderShop,
    renderMyPrayers, cleanOldBRPosts, renderBibleRats,
    renderCultStatus, renderChatContacts, renderYoungChat,
    renderLeaderInbox, updateUnreadBadge, updatePrayerBadge,
    renderMyScales,
    () => { if (typeof renderAgendaFilterOptions === 'function') renderAgendaFilterOptions(); },
    () => { if (typeof renderAdminLists === 'function') renderAdminLists(); },
    () => fillProfileForm(getProfileFromStorage()),
    renderPerfil,
    renderPrivacyPanel, renderPushPanel, renderGuardianConsents,
  ];
  for (const fn of renders) {
    try { fn(); } catch (e) { console.error('[boot render]', fn.name || fn.toString().slice(0,40), e); }
  }
  setView(views.find((view) => view.classList.contains("active") && canView(view.id))?.id || allowedViews()[0]);

  enforcePasswordChange();

  const approvalNotice = document.getElementById('approvalNotice');
  if (approvalNotice) approvalNotice.hidden = isApprovedAccount();

  // Gravação recusada pelo servidor: o dado já foi desfeito; redesenha onde ele aparecia.
  const redraw = {
    next_posts: [renderFeed], next_events: [renderCalendar, renderHeroNext], next_products: [renderShop],
    next_playlists: [renderContent], next_planos: [renderContent],
    next_settings: [renderCultStatus],
    next_messages: [renderYoungChat, renderLeaderInbox], next_group_messages: [renderGroupChat],
    next_week_group_messages: [renderWeekGroupChat], next_prayers: [renderMyPrayers, renderPrayerAdminList],
    next_biblerats_posts: [renderBibleRats], next_checklist: [renderChecklist],
    next_cell_interests: [refreshCells], next_journey_requests: [renderJourney, renderJourneyApprovalList],
    next_cells: [setupPermissions, refreshCells], next_cell_weeks: [refreshCells],
    next_scales: [renderMyScales], next_applications: [renderApplicationsList],
    next_users: [renderMyAvailability, renderAdminLists, renderServoFichas], next_servo_files: [renderServoFichas],
    next_servo_blocks: [renderServoFichas], next_occurrences: [renderServoFichas], next_attendance: [renderMyAttendance],
  };
  window.addEventListener('next:save-failed', e => (redraw[e.detail.collection] || []).forEach(fn => {
    try { fn(); } catch (err) { console.error('[redesenho]', fn.name, err); }
  }));

  // Tempo real (Supabase): baixa a tabela que mudou e redesenha a tela aberta.
  // As regras do servidor filtram o que cada pessoa recebe.
  if (supabaseClient) {
    const live = {
      next_scales: () => renderMyScales(),
      next_messages: () => { renderChatContacts(); renderYoungChat(); renderLeaderInbox(); updateUnreadBadge(); },
      next_group_messages: () => renderGroupChat(),
      next_week_group_messages: () => renderWeekGroupChat(),
      next_prayers: () => { renderMyPrayers(); updatePrayerBadge(); if (canManage()) renderPrayerAdminList(); },
      next_settings: () => renderCultStatus(),
      next_cells: () => { setupPermissions(); refreshCells(); },
      next_cell_weeks: () => refreshCells(),
      next_posts: () => renderFeed(),
      next_events: () => { renderCalendar(); renderHeroNext(); },
    };
    Object.entries(live).forEach(([table, rerender]) => {
      supabaseClient
        .channel(`realtime:${table}`)
        .on('postgres_changes', { event: '*', schema: 'public', table }, async () => {
          await dbApi.pullTable(table);
          try { rerender(); } catch (e) { console.error('[tempo real]', table, e); }
        })
        .subscribe();
    });
    // Ao voltar para o app (celular em segundo plano), sincroniza o que perdeu.
    document.addEventListener('visibilitychange', async () => {
      if (document.visibilityState !== 'visible') return;
      await dbApi.syncFromCloud();
      Object.values(live).forEach((rerender) => { try { rerender(); } catch { /* tela fechada */ } });
    });
  }

  // Atualização leve da tela aberta a cada 15s (horários relativos, contadores).
  setInterval(() => {
    const active = document.querySelector('.view.active');
    if (!active) return;
    if (active.id === 'conversa') renderYoungChat();
    if (active.id === 'mensagens') renderLeaderInbox();
    updateUnreadBadge();
    updatePrayerBadge();
    if (active.id === 'oracao') renderMyPrayers();
    if (active.id === 'gestao') renderPrayerAdminList();
    if (active.id === 'home') { renderFeed(); renderHeroNext(); renderCultStatus(); renderDailyVerse(); renderBirthdays(); renderCallReminder(); renderCellsBrief(); }
    if (active.id === 'agenda') renderCalendar();
  }, 15000);
}

// Sem sessão, nucleo.js já redirecionou para o login.
if (currentUser) boot();