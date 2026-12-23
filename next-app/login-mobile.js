// Next · tela de entrada e cadastro (celular)
// Arquivo carregado por index.html (fora do HTML para permitir a política de segurança CSP).
      (function () {
        const mobileEl = document.getElementById('mobileLogin');
        if (!mobileEl || window.getComputedStyle(mobileEl).display === 'none') return;

        // ── Tabs ──────────────────────────────────────────────────────────────
        const tabLogin    = document.getElementById('mTabLogin');
        const tabRegister = document.getElementById('mTabRegister');
        const panelLogin  = document.getElementById('mLoginPanel');
        const panelReg    = document.getElementById('mRegisterPanel');
        const forgotPanel = document.getElementById('mForgotPanel');

        function showTab(tab) {
          [tabLogin, tabRegister].forEach(t => { t.classList.remove('active'); t.setAttribute('aria-selected','false'); });
          [panelLogin, panelReg].forEach(p => p.classList.remove('active'));
          forgotPanel.style.display = 'none';
          tab.classList.add('active');
          tab.setAttribute('aria-selected','true');
          if (tab === tabLogin) panelLogin.classList.add('active');
          else panelReg.classList.add('active');
        }

        tabLogin.addEventListener('click', () => showTab(tabLogin));
        tabRegister.addEventListener('click', () => showTab(tabRegister));

        // ── Toggle olho senha ─────────────────────────────────────────────────
        const mPasswordInput = document.getElementById('mPassword');
        document.getElementById('mToggleEye').addEventListener('click', () => {
          mPasswordInput.type = mPasswordInput.type === 'text' ? 'password' : 'text';
        });

        // ── Esqueci senha ──────────────────────────────────────────────────────
        document.getElementById('mShowForgot').addEventListener('click', e => {
          e.preventDefault();
          panelLogin.classList.remove('active');
          tabLogin.classList.remove('active');
          forgotPanel.style.display = 'block';
        });

        document.getElementById('mBackToLogin').addEventListener('click', () => {
          forgotPanel.style.display = 'none';
          panelLogin.classList.add('active');
          tabLogin.classList.add('active');
          tabLogin.setAttribute('aria-selected','true');
          document.getElementById('mForgotMessage').textContent = '';
        });

        document.getElementById('mForgotForm').addEventListener('submit', async e => {
          e.preventDefault();
          const msg = document.getElementById('mForgotMessage');
          msg.textContent = 'Enviando...';
          msg.style.color = '';
          await NextAuth.resetPassword(document.getElementById('mForgotEmail').value.trim());
          msg.textContent = 'Se o e-mail estiver cadastrado, você receberá um link de recuperação.';
          msg.style.color = '#10b981';
          document.getElementById('mForgotEmail').value = '';
        });

        // ── Login ──────────────────────────────────────────────────────────────
        document.getElementById('mLoginForm').addEventListener('submit', async e => {
          e.preventDefault();
          const msg = document.getElementById('mMessage');

          if (typeof NextSecurity !== 'undefined' && NextSecurity.isLockedOut()) {
            msg.textContent = `🔒 Muitas tentativas. Aguarde ${Math.ceil(NextSecurity.lockoutSecondsLeft()/60)} minuto(s).`;
            msg.style.color = '#dc2626';
            return;
          }

          msg.textContent = 'Carregando...';
          msg.style.color = '';

          let user;
          try {
            user = await NextAuth.login(
              document.getElementById('mEmail').value.trim(),
              document.getElementById('mPassword').value
            );
          } catch (err) {
            msg.textContent = err.message || 'Erro ao entrar. Tente novamente.';
            msg.style.color = '#dc2626';
            return;
          }

          if (!user) {
            msg.textContent = 'E-mail ou senha inválidos.';
            msg.style.color = '#dc2626';
            return;
          }
          msg.style.color = '';
          checkCellPopup(user);
        });

        // ── Google (stub) ─────────────────────────────────────────────────────
        document.getElementById('mGoogleBtn').addEventListener('click', () => {
          alert('Login com Google em breve! 🚀');
        });

        // ── Cadastro ──────────────────────────────────────────────────────────
        let mPendingUser = null;
        let mCellChoice  = null;

        document.getElementById('mCellYes').addEventListener('click', () => {
          mCellChoice = 'yes';
          document.getElementById('mCellYes').classList.add('active');
          document.getElementById('mCellNo').classList.remove('active');
          document.getElementById('mProfCell').value = 'yes';
        });

        document.getElementById('mCellNo').addEventListener('click', () => {
          mCellChoice = 'no';
          document.getElementById('mCellNo').classList.add('active');
          document.getElementById('mCellYes').classList.remove('active');
          document.getElementById('mProfCell').value = 'no';
        });

        document.getElementById('mRegisterForm').addEventListener('submit', async e => {
          e.preventDefault();
          const msg = document.getElementById('mRegMessage');
          msg.textContent = 'Criando conta...';
          msg.style.color = '';

          let user;
          try {
            user = await NextAuth.register(
              document.getElementById('mRegName').value.trim(),
              document.getElementById('mRegEmail').value.trim(),
              document.getElementById('mRegPassword').value
            );
          } catch (err) {
            msg.textContent = err.message || 'Erro ao criar conta.';
            msg.style.color = '#dc2626';
            return;
          }

          if (!user) {
            msg.textContent = 'Já existe uma conta com esse e-mail. Faça login ou use "Esqueci minha senha".';
            msg.style.color = '#dc2626';
            return;
          }

          mPendingUser = user;
          document.getElementById('mSlideWrapper').classList.add('shifted');
        });

        document.getElementById('mProfileStep2Form').addEventListener('submit', async e => {
          e.preventDefault();
          if (!mCellChoice) {
            document.getElementById('mProfMessage').textContent = 'Selecione se você participa de célula.';
            return;
          }

        const field=k=>document.getElementById('mProf'+k).value.trim();
        const birthday=field('Age'),now=new Date(),dob=new Date(birthday+'T12:00:00');
        const age=now.getFullYear()-dob.getFullYear()-Number(now.getMonth()<dob.getMonth()||now.getMonth()===dob.getMonth()&&now.getDate()<dob.getDate());
        if(!birthday||age<13)return alert('Confira a data de nascimento. Idade mínima de 13 anos.');
        const responsible=field('NameGuardian');
        if(age<18&&!responsible)return alert('Informe o nome do responsável.');
        const family={birthday,responsible,guardianPhone:field('TelGuardian'),guardianEmail:field('MailGuardian'),guardianState:responsible?'pending':'',privacyAcceptedAt:Date.now()};
          const phone   = document.getElementById('mProfPhone').value.trim();
          const city    = document.getElementById('mProfCity').value;
          const hasCell = mCellChoice === 'yes';

          if (mPendingUser && !(await NextDB.save('next_users', { ...mPendingUser, age, phone, city, hasCell, ...family }))) {
            document.getElementById('mProfMessage').textContent = 'Não foi possível salvar seus dados. Confira a internet e tente de novo.';
            return;
          }
          NextAuth.updateSession({ age, phone, city, hasCell, ...family });

          const freshUser = NextAuth.currentUser();
          if (!hasCell) {
            showCellPopup(freshUser || { city, id: mPendingUser?.id, name: mPendingUser?.name });
          } else {
            window.location.href = 'next.html';
          }
        });
      })();
