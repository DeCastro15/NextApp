// Next · tela de entrada e cadastro (computador)
// Arquivo carregado por index.html (fora do HTML para permitir a política de segurança CSP).
      // ── Cell data ────────────────────────────────────────────────────────────
      const CELLS = [
        {
          id: 'cell_serra_boulevard',
          name: 'Célula Boulevard',
          city: 'Serra',
          leaders: ['Matheus', 'Julya Lemes'],
          day: 'Todas as terças',
          weekdayNum: 2, // 0=Dom, 2=Ter, 4=Qui, 6=Sab
          time: '20h00',
          location: 'Boulevard Lagoa',
          whatsapp: null,
        },
        {
          id: 'cell_vitoria_jc',
          name: 'Célula JC',
          city: 'Vitória',
          leaders: ['Matheus Santana', 'Gabriel Gaiger', 'Nayuri', 'Arthur Mendes'],
          day: 'Todas as terças',
          weekdayNum: 2,
          time: '20h00',
          location: 'Edifício Capri',
          whatsapp: null,
        },
        {
          id: 'cell_vilavelha_farol',
          name: 'Célula Farol',
          city: 'Vila Velha',
          leaders: ['Rebeca Martins', 'Felipe Souza'],
          day: 'Todas as quintas',
          weekdayNum: 4,
          time: '19h30',
          location: 'Praia de Itaparica',
          whatsapp: null,
        },
      ];

      // Expõe as células para que next.js possa usar
      window.NEXT_CELLS = CELLS;

      // ── Auth check ───────────────────────────────────────────────────────────
      // Só redireciona automaticamente se o usuário NÃO clicou em "sair" explicitamente.
      // O parâmetro ?logout=1 na URL indica que o usuário saiu e não deve ser redirecionado.
      const _urlParams = new URLSearchParams(window.location.search);
      const _justLoggedOut = _urlParams.has('logout');
      const currentUser = NextAuth.currentUser();
      if (currentUser && !_justLoggedOut) checkCellPopup(currentUser);

      // ── Cell popup ───────────────────────────────────────────────────────────
      function checkCellPopup(user) {
        const isYoung = ['jovem', 'responsavel'].includes(user.role);
        const hasCell = user.hasCell === true;

        if (!isYoung || hasCell) {
          window.location.href = 'next.html';
          return;
        }

        const dismissedUntil = parseInt(localStorage.getItem(`cellDismissed:${user.id}`) || '0');
        if (dismissedUntil > Date.now()) {
          window.location.href = 'next.html';
          return;
        }

        showCellPopup(user);
      }

      function showCellPopup(user) {
        const city = user.city || '';
        const filtered = CELLS.filter(c => c.city === city);
        const list = filtered.length > 0 ? filtered : CELLS;

        document.getElementById('cellModalDesc').textContent = city
          ? `Células disponíveis em ${city}. Participar transforma a caminhada.`
          : 'Células disponíveis próximas a você. Participar transforma a caminhada.';

        document.getElementById('cellList').innerHTML = list.map(cell => `
          <div class="cell-card">
            <div class="cell-card-top">
              <span class="cell-name">${cell.name}</span>
              <span class="cell-city-badge">${cell.city}</span>
            </div>
            <div class="cell-meta">📅 ${cell.day} às ${cell.time} &nbsp;|&nbsp; 📍 ${cell.location}</div>
            <div class="cell-leaders">
              ${cell.leaders.map(l => `<span class="leader-chip">👤 ${l}</span>`).join('')}
            </div>
            <button class="cell-join-btn" type="button" data-cell="${cell.id}">
              Participar 🙌
            </button>
          </div>
        `).join('');

        document.getElementById('cellList').onclick = e => {
          const btn = e.target.closest('[data-cell]');
          if (btn) joinCell(btn.dataset.cell, user.id);
        };
        document.getElementById('cellOverlay').classList.remove('hidden');

        document.getElementById('cellLaterBtn').onclick = () => {
          const seven = Date.now() + 7 * 24 * 60 * 60 * 1000;
          localStorage.setItem(`cellDismissed:${user.id}`, String(seven));
          window.location.href = 'next.html';
        };
      }

      function getIsoWeekKey(date) {
        const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
        const day = d.getUTCDay() || 7;
        d.setUTCDate(d.getUTCDate() + 4 - day);
        const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
        const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
        return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
      }

      function getUnlockedCellDateFromIndex(cell) {
        let confirmed;
        try { confirmed = (JSON.parse(localStorage.getItem('next_cell_week_confirmed')) || {})[cell.id]; } catch { confirmed = null; }
        const today = new Date();
        today.setHours(0,0,0,0);
        const monday = new Date(today);
        const dow = monday.getDay() || 7;
        monday.setDate(monday.getDate() - dow + 1);
        if (!confirmed) {
          // Primeira vez: ocorrência desta semana
          const d = new Date(monday);
          let tries = 0;
          while (d.getDay() !== cell.weekdayNum && tries < 8) { d.setDate(d.getDate() + 1); tries++; }
          return tries < 8 ? d : null;
        }
        // Semana permitida = confirmed + 1
        const [yr, wk] = confirmed.split('-W').map(Number);
        const jan4 = new Date(Date.UTC(yr, 0, 4));
        const sw1 = new Date(jan4);
        sw1.setUTCDate(jan4.getUTCDate() - (jan4.getUTCDay() || 7) + 1);
        const nextMon = new Date(sw1);
        nextMon.setUTCDate(sw1.getUTCDate() + wk * 7);
        nextMon.setHours(0,0,0,0);
        const thisWeek = getIsoWeekKey(today);
        const allowed = getIsoWeekKey(nextMon);
        if (allowed > thisWeek) return null;
        const d = new Date(nextMon);
        let tries = 0;
        while (d.getDay() !== cell.weekdayNum && tries < 8) { d.setDate(d.getDate() + 1); tries++; }
        return tries < 8 ? d : null;
      }

      function joinCell(cellId, userId) {
        const cell = CELLS.find(c => c.id === cellId);
        if (!cell) return;

        const date = getUnlockedCellDateFromIndex(cell);

        if (date) {
          const eventId = `cell_${cellId}_${userId}_${date.getTime()}`;
          NextDB.save('next_events', {
            id: eventId,
            date: String(date.getDate()),
            month: date.toLocaleDateString('pt-BR', { month: 'long' }),
            weekDay: date.toLocaleDateString('pt-BR', { weekday: 'long' }),
            time: cell.time,
            title: `Célula — ${cell.name}`,
            text: `Encontro de célula em ${cell.location}.`,
            detail: `Célula ${cell.name} com ${cell.leaders.join(', ')} em ${cell.location}.`,
            location: cell.location,
            audience: 'jovens',
            isCellEvent: true,
            cellId: cell.id,
            cellName: cell.name,
            participantId: userId,
            cellWeekKey: getIsoWeekKey(date),
            status: 'pending_leader',
          });
        }

        // Salva interesse na célula para a liderança ver (pendente de confirmação)
        NextDB.save('next_cell_interests', {
          id: `ci_${Date.now()}`,
          userId,
          userName: NextAuth.currentUser()?.name || '',
          userCity: NextAuth.currentUser()?.city || '',
          cellId: cell.id,
          cellName: cell.name,
          status: 'pending',
          createdAt: Date.now(),
        });

        // Atualiza sessão com a célula escolhida
        NextAuth.updateSession({ pendingCellId: cell.id, pendingCellName: cell.name });

        window.location.href = 'next.html';
      }

      // ── DOM refs ──────────────────────────────────────────────────────────────
      const loginForm       = document.querySelector('#loginForm');
      const registerForm    = document.querySelector('#registerForm');
      const registerWrapper = document.querySelector('#registerWrapper');
      const profileStep2    = document.querySelector('#profileStep2Form');
      const forgotForm      = document.querySelector('#forgotForm');
      const toggleBtn       = document.querySelector('#toggleFormBtn');
      const showForgotBtn   = document.querySelector('#showForgotBtn');
      const backToLoginBtn  = document.querySelector('#backToLoginBtn');
      const cardTitle       = document.querySelector('#cardTitle');
      const cardDesc        = document.querySelector('#cardDesc');
      const slideWrapper    = document.querySelector('#slideWrapper');

      let cellChoice = null;
      let pendingUser = null;

      // Célula toggle
      document.getElementById('cellYes').addEventListener('click', () => {
        cellChoice = 'yes';
        document.getElementById('cellYes').classList.add('active');
        document.getElementById('cellNo').classList.remove('active');
        document.getElementById('profCell').value = 'yes';
      });

      document.getElementById('cellNo').addEventListener('click', () => {
        cellChoice = 'no';
        document.getElementById('cellNo').classList.add('active');
        document.getElementById('cellYes').classList.remove('active');
        document.getElementById('profCell').value = 'no';
      });

      // ── Toggle login / register ──────────────────────────────────────────────
      toggleBtn.addEventListener('click', () => {
        const isLogin = loginForm.style.display !== 'none';
        loginForm.style.display       = isLogin ? 'none' : 'grid';
        forgotForm.style.display      = 'none';
        registerWrapper.style.display = isLogin ? 'block' : 'none';
        slideWrapper.classList.remove('shifted');
        cardTitle.textContent = isLogin ? 'Criar Conta' : 'Entrar';
        cardDesc.textContent  = isLogin ? 'Preencha seus dados para começar.' : 'Use uma conta cadastrada ou crie a sua.';
        toggleBtn.textContent = isLogin ? 'Já tenho conta. Fazer login' : 'Não tem conta? Cadastre-se';
        toggleBtn.style.display = 'block';
      });

      // ── Forgot ───────────────────────────────────────────────────────────────
      showForgotBtn.addEventListener('click', e => {
        e.preventDefault();
        loginForm.style.display       = 'none';
        registerWrapper.style.display = 'none';
        forgotForm.style.display      = 'grid';
        toggleBtn.style.display       = 'none';
        cardTitle.textContent = 'Recuperar Senha';
        cardDesc.textContent  = 'Enviaremos um link de recuperação para o seu e-mail.';
      });

      backToLoginBtn.addEventListener('click', () => {
        forgotForm.style.display  = 'none';
        loginForm.style.display   = 'grid';
        toggleBtn.style.display   = 'block';
        cardTitle.textContent     = 'Entrar';
        cardDesc.textContent      = 'Use uma conta cadastrada ou crie a sua.';
        document.querySelector('#forgotMessage').textContent = '';
      });

      // ── Login ────────────────────────────────────────────────────────────────
      loginForm.addEventListener('submit', async e => {
        e.preventDefault();
        const msgEl = document.querySelector('#message');

        // Verifica lockout antes de tentar
        if (typeof NextSecurity !== 'undefined' && NextSecurity.isLockedOut()) {
          const secs = NextSecurity.lockoutSecondsLeft();
          const mins = Math.ceil(secs / 60);
          msgEl.textContent = `🔒 Muitas tentativas. Aguarde ${mins} minuto(s).`;
          msgEl.style.color = '#dc2626';
          return;
        }

        msgEl.textContent = 'Carregando...';
        msgEl.style.color = '';

        let user;
        try {
          user = await NextAuth.login(
            document.querySelector('#email').value.trim(),
            document.querySelector('#password').value
          );
        } catch (err) {
          msgEl.textContent = err.message || 'Erro ao entrar. Tente novamente.';
          msgEl.style.color = '#dc2626';
          return;
        }

        if (!user) {
          msgEl.textContent = 'E-mail ou senha inválidos.';
          msgEl.style.color = '#dc2626';
          return;
        }
        msgEl.style.color = '';
        checkCellPopup(user);
      });

      // ── Register step 1 ──────────────────────────────────────────────────────
      registerForm.addEventListener('submit', async e => {
        e.preventDefault();
        const regMsg = document.querySelector('#regMessage');
        regMsg.textContent = 'Criando conta...';
        regMsg.style.color = '';
        const name     = document.querySelector('#regName').value.trim();
        const email    = document.querySelector('#regEmail').value.trim();
        const password = document.querySelector('#regPassword').value;

        let user;
        try {
          user = await NextAuth.register(name, email, password);
        } catch (err) {
          regMsg.textContent = err.message || 'Erro ao criar conta.';
          regMsg.style.color = '#dc2626';
          return;
        }

        if (!user) {
          regMsg.textContent = 'Já existe uma conta com esse e-mail. Faça login ou use "Esqueci minha senha".';
          regMsg.style.color = '#dc2626';
          return;
        }
        pendingUser = user;

        // Slide para etapa 2 (etapa 2 se torna visível via CSS)
        cardTitle.textContent = 'Quase lá! 👋';
        cardDesc.textContent  = 'Conta criada. Nos conta um pouco sobre você.';
        slideWrapper.classList.add('shifted');
      });

      // ── Register step 2 (perfil) ─────────────────────────────────────────────
      profileStep2.addEventListener('submit', async e => {
        e.preventDefault();
        if (!cellChoice) {
          document.querySelector('#profMessage').textContent = 'Selecione se você participa de célula.';
          return;
        }

        const field=k=>document.getElementById('prof'+k).value.trim();
        const birthday=field('Age'),now=new Date(),dob=new Date(birthday+'T12:00:00');
        const age=now.getFullYear()-dob.getFullYear()-Number(now.getMonth()<dob.getMonth()||now.getMonth()===dob.getMonth()&&now.getDate()<dob.getDate());
        if(!birthday||age<13)return alert('Confira a data de nascimento. Idade mínima de 13 anos.');
        const responsible=field('NameGuardian');
        if(age<18&&!responsible)return alert('Informe o nome do responsável.');
        const family={birthday,responsible,guardianPhone:field('TelGuardian'),guardianEmail:field('MailGuardian'),guardianState:responsible?'pending':'',privacyAcceptedAt:Date.now()};
        const phone   = document.querySelector('#profPhone').value.trim();
        const city    = document.querySelector('#profCity').value;
        const hasCell = cellChoice === 'yes';

        NextAuth.updateSession({ age, phone, city, hasCell, ...family });

        if (pendingUser) {
          await NextDB.save('next_users', { ...pendingUser, age, phone, city, hasCell, ...family });
        }

        const freshUser = NextAuth.currentUser();

        if (!hasCell) {
          showCellPopup(freshUser || { city, id: pendingUser?.id, name: pendingUser?.name });
        } else {
          window.location.href = 'next.html';
        }
      });

      // ── Forgot submit ────────────────────────────────────────────────────────
      forgotForm.addEventListener('submit', async e => {
        e.preventDefault();
        const msg = document.querySelector('#forgotMessage');
        msg.textContent = 'Enviando...';
        msg.style.color = 'var(--ink)';
        await NextAuth.resetPassword(document.querySelector('#forgotEmail').value.trim());
        msg.textContent = 'Se o e-mail estiver cadastrado, você receberá um link de recuperação.';
        msg.style.color = '#10b981';
        document.querySelector('#forgotEmail').value = '';
      });
