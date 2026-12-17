// Next · privacidade e LGPD
// Arquivo carregado por next.html; a ordem dos <script> importa.
//  - Configurações → "Privacidade e dados": política, baixar meus dados, pedir exclusão.
//  - Gestão → "Pedidos de exclusão": a liderança geral conclui a exclusão.
//  - Início (responsável) → autorizar a participação do filho menor de idade.
// As mesmas regras valem no servidor (supabase/compartilhado.sql e supabase/lgpd.sql).

// Menor de 18 anos pela data de nascimento (ou pela idade informada); null se não souber.
function isMinorUser(user) {
  const birthday = String(user?.birthday || '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
    const [y, m, d] = birthday.split('-').map(Number);
    const now = new Date();
    const birthdayPassed = now.getMonth() + 1 > m || (now.getMonth() + 1 === m && now.getDate() >= d);
    return now.getFullYear() - y - (birthdayPassed ? 0 : 1) < 18;
  }
  if (/^\d{1,3}$/.test(String(user?.age ?? ''))) return Number(user.age) < 18;
  return null;
}

// Autorização dada pelo próprio responsável vinculado e confirmado.
function hasGuardianConsent(user) {
  return user?.guardianState === 'confirmed' && !!user.guardianId && user.guardianConsentBy === user.guardianId;
}

function formatDateBR(ms) {
  return new Date(Number(ms)).toLocaleDateString('pt-BR');
}

// ── Configurações ──────────────────────────────────────────────────────────
function renderPrivacyPanel() {
  const panel = document.getElementById('privacyPanel');
  if (!panel) return;
  const me = getUsers().find((u) => u.id === currentUser.id) || currentUser;
  const requested = me.deletionRequestedAt;

  panel.innerHTML = `
    <div>
      <p class="eyebrow">LGPD</p>
      <h3>Privacidade e dados</h3>
      <p class="profile-access-text">Veja como o Next usa e protege seus dados na
        <a href="politica.html" target="_blank" rel="noopener">Política de Privacidade</a>.
        Para corrigir algum dado, edite o seu perfil nesta tela.</p>
    </div>
    <div class="profile-access-links">
      <button class="ghost-button" type="button" data-privacy="password">🔑 Trocar senha</button>
      <button class="ghost-button" type="button" data-privacy="export">⬇️ Baixar meus dados</button>
      ${requested
        ? '<button class="ghost-button" type="button" data-privacy="cancel">Cancelar pedido de exclusão</button>'
        : '<button class="ghost-button danger" type="button" data-privacy="delete">🗑️ Solicitar exclusão dos meus dados</button>'}
    </div>
    ${requested ? `<p class="safety-note">Pedido de exclusão enviado em ${formatDateBR(requested)}.
      A liderança geral vai concluir a exclusão; depois disso, a conta e os dados ligados a ela deixam de existir.</p>` : ''}`;

  panel.onclick = async (e) => {
    const action = e.target.closest('[data-privacy]')?.dataset.privacy;
    if (action === 'password') return openPasswordModal(false);
    if (action === 'export') return exportMyData();
    if (action === 'delete') {
      if (!confirm('Pedir a exclusão da sua conta e dos seus dados? A liderança geral vai concluir o pedido, e isso não pode ser desfeito depois.')) return;
      await saveItem('next_users', { id: currentUser.id, deletionRequestedAt: Date.now() });
      toast('Pedido de exclusão enviado à liderança.', 'success');
    }
    if (action === 'cancel') {
      await saveItem('next_users', { id: currentUser.id, deletionRequestedAt: null });
      toast('Pedido de exclusão cancelado.', 'info');
    }
    renderPrivacyPanel();
  };
}

// Cópia dos dados da pessoa que estão neste aparelho (direito de acesso, art. 18 da LGPD).
function exportMyData() {
  const id = currentUser.id;
  const mine = (item) => item.id === id || item.userId === id || item.senderId === id
    || String(item.threadId || '').includes(id);
  const records = {};
  CLOUD_TABLES.forEach((table) => {
    const items = getAll(table, []).filter(mine).map(({ password, ...rest }) => rest);
    if (items.length) records[table] = items;
  });
  const data = { exportadoEm: new Date().toISOString(), conta: currentUser.email || '', registros: records };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'meus-dados-next.json' });
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ── Gestão (liderança geral) ─────────────────────────────────────────────────
function renderDeletionRequests() {
  const root = document.getElementById('deletionRequests');
  if (!root || !canManage()) return;
  const pending = getUsers().filter((u) => u.deletionRequestedAt);
  root.innerHTML = '<h3>Pedidos de exclusão de dados</h3>' + (pending.map((u) => `
    <article class="ficha-readonly" data-id="${escapeHtml(u.id)}">
      <strong>${escapeHtml(u.name)}</strong>
      <span>${escapeHtml([u.email, 'pedido em ' + formatDateBR(u.deletionRequestedAt)].filter(Boolean).join(' · '))}</span>
      <div>${u.id === currentUser.id
        ? '<span class="safety-note">Outra pessoa da liderança geral conclui este pedido.</span>'
        : '<button class="ficha-chip danger" type="button" data-erase>Excluir definitivamente</button>'}</div>
    </article>`).join('') || '<p class="safety-note">Nenhum pedido de exclusão.</p>');

  root.onclick = async (e) => {
    const card = e.target.closest('[data-erase]') && e.target.closest('article');
    if (!card || !canManage()) return;
    const user = getUsers().find((u) => u.id === card.dataset.id);
    if (!user || !confirm(`Excluir definitivamente a conta de ${user.name} e os dados ligados a ela? Não é possível desfazer.`)) return;
    if (await dbApi.eraseUser(user.id)) toast('Conta e dados excluídos.', 'success');
    renderDeletionRequests();
    renderPendingAccounts();
  };
}

// ── Início (responsável) ─────────────────────────────────────────────────────
function renderGuardianConsents() {
  const root = document.getElementById('guardianConsents');
  if (!root) return;
  const children = getUsers().filter((u) => u.guardianId === currentUser.id
    && u.guardianState === 'confirmed' && !hasGuardianConsent(u));
  root.classList.toggle('hidden', !children.length);
  if (!children.length) { root.innerHTML = ''; return; }

  root.innerHTML = `
    <div>
      <p class="eyebrow">Autorização do responsável</p>
      <h3>${children.length > 1 ? 'Autorize a participação dos seus filhos' : 'Autorize a participação do seu filho(a)'}</h3>
      <p class="profile-access-text">A liderança confirmou que você é o responsável. Com a sua autorização, o cadastro
        pode ser aprovado e os dados serão usados como explica a
        <a href="politica.html" target="_blank" rel="noopener">Política de Privacidade</a>.</p>
    </div>
    <div class="profile-access-links">${children.map((c) => `
      <button class="primary-button" type="button" data-consent="${escapeHtml(c.id)}">✅ Autorizo a participação de ${escapeHtml(c.name)}</button>`).join('')}
    </div>`;

  root.onclick = async (e) => {
    const id = e.target.closest('[data-consent]')?.dataset.consent;
    if (!id) return;
    if (await dbApi.guardianConsent(id, currentUser.id)) toast('Autorização registrada. Obrigado!', 'success');
    renderGuardianConsents();
  };
}
