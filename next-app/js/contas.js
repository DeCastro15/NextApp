// Next · contas criadas pela liderança geral e troca de senha
// Arquivo carregado por next.html antes de main.js; a ordem dos <script> importa.
//  - Gestão → Cadastrar servo: cria a conta com senha provisória, aprova (maiores de 18)
//    e coloca nas equipes. Menores aguardam a autorização do responsável (LGPD).
//  - Quem entra com senha provisória precisa criar a própria senha antes de usar o app.
//  - Configurações → Trocar senha: a mesma janela, para qualquer pessoa.

// Senha provisória fácil de ditar: sem letras/números parecidos (0/O, 1/l/I).
function generateTempPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function renderCreateAccountPanel() {
  const root = document.getElementById('createAccountPanel');
  if (!root) return;
  root.hidden = !canManage();
  if (root.hidden) return;
  const teams = getCoordinations();
  const maxBirthday = new Date(Date.now() - 13 * 365.25 * 86400000).toISOString().slice(0, 10);

  root.innerHTML = `
    <h3>Cadastrar servo</h3>
    <p class="safety-note">Crie a conta e entregue o login à pessoa. No primeiro acesso ela cria a própria senha.</p>
    <form id="createAccountForm" class="create-account-form">
      <label>Nome completo<input name="name" type="text" maxlength="80" autocomplete="off" required /></label>
      <label>E-mail<input name="email" type="email" maxlength="120" autocomplete="off" required /></label>
      <label>Data de nascimento<input name="birthday" type="date" max="${maxBirthday}" required /></label>
      <label>Telefone<input name="phone" type="tel" maxlength="20" placeholder="(00) 00000-0000" /></label>
      <label>Senha provisória
        <span class="temp-password-row">
          <input name="password" type="text" minlength="8" maxlength="72" autocomplete="off" required />
          <button class="ghost-button" type="button" data-new-password>Gerar</button>
        </span>
      </label>
      <fieldset class="create-account-teams">
        <legend>Equipes</legend>
        ${teams.map((c) => `
          <label class="toggle-row"><input type="checkbox" name="team" value="${escapeHtml(c.id)}" /> <span>${escapeHtml(c.name)}</span></label>`).join('')
          || '<p class="safety-note">Nenhuma coordenação cadastrada.</p>'}
      </fieldset>
      <button class="primary-button" type="submit">Criar conta</button>
      <p class="form-message" role="status" data-create-message></p>
    </form>
    <div data-create-result></div>`;

  const form = root.querySelector('#createAccountForm');
  form.elements.password.value = generateTempPassword();
  root.querySelector('[data-new-password]').onclick = () => { form.elements.password.value = generateTempPassword(); };

  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!canManage()) return;
    const message = root.querySelector('[data-create-message]');
    const button = form.querySelector('button[type="submit"]');
    const data = {
      name: form.elements.name.value.replace(/[<>]/g, '').trim(),
      email: form.elements.email.value.trim().toLowerCase(),
      password: form.elements.password.value,
      birthday: form.elements.birthday.value,
      phone: form.elements.phone.value.trim(),
    };
    const chosen = [...form.querySelectorAll('input[name="team"]:checked')].map((c) => c.value);
    if (data.name.length < 2) { message.textContent = 'Informe o nome completo.'; return; }
    if (!NextSecurity.isValidEmail(data.email)) { message.textContent = 'E-mail inválido.'; return; }
    if (data.password.length < 8) { message.textContent = 'A senha provisória precisa ter ao menos 8 caracteres.'; return; }
    if (!data.birthday || data.birthday > maxBirthday) { message.textContent = 'Confira a data de nascimento (idade mínima de 13 anos).'; return; }

    button.disabled = true;
    message.textContent = 'Criando a conta...';
    try {
      const created = await dbApi.createAccount(data);
      // Equipes: só para maiores (o menor entra nas equipes depois da autorização do responsável).
      const teamsOk = created.minor || !chosen.length || changeTeams(created.id, chosen);
      renderAdminLists();   // redesenha a Gestão (inclusive este painel, com o formulário limpo)
      if (typeof renderServoFichas === 'function') renderServoFichas();
      showCreatedAccount(document.getElementById('createAccountPanel'), data, created, teamsOk && !created.minor ? chosen : []);
    } catch (error) {
      message.textContent = error.message || 'Não foi possível criar a conta.';
      button.disabled = false;
    }
  };
}

// Resumo para entregar à pessoa (e-mail + senha provisória), com botão de copiar.
function showCreatedAccount(root, data, created, teams) {
  const box = root.querySelector('[data-create-result]');
  const site = location.origin && location.origin !== 'null' ? location.origin : '';
  const text = `Seu acesso ao app Next${site ? ` (${site})` : ''}:\nE-mail: ${data.email}\nSenha provisória: ${data.password}\nNo primeiro acesso você vai criar a sua própria senha.`;
  box.innerHTML = `
    <article class="ficha-readonly created-account">
      <strong>✓ Conta criada: ${escapeHtml(data.name)}</strong>
      <span>E-mail: <b>${escapeHtml(data.email)}</b></span>
      <span>Senha provisória: <b class="temp-password">${escapeHtml(data.password)}</b></span>
      ${created.minor
        ? '<span class="small-badge badge-pending">Menor de idade · vincule o responsável; depois da autorização dele, aprove o cadastro e inclua nas equipes</span>'
        : `<span>${teams.length ? 'Equipes: ' + escapeHtml(formatServoType(teams)) : 'Sem equipe por enquanto'}</span>`}
      <div><button class="ficha-chip" type="button" data-copy-login>Copiar login</button></div>
    </article>`;
  box.querySelector('[data-copy-login]').onclick = async () => {
    try { await navigator.clipboard.writeText(text); toast('Login copiado. É só colar no WhatsApp.', 'success'); }
    catch { toast('Não foi possível copiar. Anote o e-mail e a senha.', 'warn'); }
  };
}

// Janela de troca de senha. forced = senha provisória: não fecha até criar a nova senha.
function openPasswordModal(forced = false) {
  document.getElementById('passwordOverlay')?.remove();
  const box = document.createElement('div');
  box.className = 'ficha-overlay';
  box.id = 'passwordOverlay';
  box.innerHTML = `
    <section class="ficha-modal nx-stack password-modal" role="dialog" aria-modal="true" aria-labelledby="passwordTitle">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:12px">
        <h2 id="passwordTitle" style="font-size:1.2rem">${forced ? 'Crie a sua senha' : 'Trocar senha'}</h2>
        ${forced ? '' : '<button class="ficha-chip" type="button" data-close>Fechar</button>'}
      </header>
      ${forced ? '<p class="safety-note">Você entrou com uma senha provisória. Crie agora uma senha só sua para continuar.</p>' : ''}
      <form class="panel-form" id="passwordForm" style="box-shadow:none;padding:0;border:0">
        <label>Nova senha<input name="password" type="password" minlength="8" maxlength="72" autocomplete="new-password" required /></label>
        <label>Repita a nova senha<input name="confirm" type="password" minlength="8" maxlength="72" autocomplete="new-password" required /></label>
        <button class="primary-button" type="submit">Salvar senha</button>
        <p class="form-message" role="status" data-password-message></p>
        ${forced ? '<button class="ghost-button" type="button" data-logout>Sair da conta</button>' : ''}
      </form>
    </section>`;
  document.body.appendChild(box);

  const close = () => box.remove();
  if (!forced) {
    box.querySelector('[data-close]').onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
    box.onkeydown = (e) => { if (e.key === 'Escape') close(); };
  } else {
    box.querySelector('[data-logout]').onclick = () => authApi.logout();
  }

  const form = box.querySelector('#passwordForm');
  const message = box.querySelector('[data-password-message]');
  form.elements.password.focus();
  form.onsubmit = async (event) => {
    event.preventDefault();
    const pass = form.elements.password.value;
    if (pass !== form.elements.confirm.value) { message.textContent = 'As senhas não são iguais.'; return; }
    if (pass.length < 8) { message.textContent = 'Use ao menos 8 caracteres.'; return; }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    message.textContent = 'Salvando...';
    try {
      await authApi.changePassword(pass);
      if (currentUser.mustChangePassword) {
        await saveItem('next_users', { id: currentUser.id, mustChangePassword: false });
        currentUser.mustChangePassword = false;
        authApi.updateSession({ mustChangePassword: false });
      }
      close();
      toast('Senha salva. Use a nova senha nos próximos acessos.', 'success');
    } catch (error) {
      message.textContent = error.message || 'Não foi possível salvar a senha.';
      button.disabled = false;
    }
  };
}

// Chamado no início do app: quem está com senha provisória cria a própria senha.
function enforcePasswordChange() {
  if (currentUser?.mustChangePassword) openPasswordModal(true);
}
