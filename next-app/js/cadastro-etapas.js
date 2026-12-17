// Next · cadastro em etapas (perfil depois da conta criada).
// Cada formulário de perfil tem páginas .reg-page que deslizam para o lado.
// A página marcada com data-only="minor" só aparece para menores de 18 anos.
// O salvamento continua em login.js / login-mobile.js (submit do formulário).
(function () {
  function ageFrom(value) {
    if (!value) return null;
    const now = new Date();
    const dob = new Date(value + 'T12:00:00');
    if (Number.isNaN(dob.getTime())) return null;
    const beforeBirthday = now.getMonth() < dob.getMonth()
      || (now.getMonth() === dob.getMonth() && now.getDate() < dob.getDate());
    return now.getFullYear() - dob.getFullYear() - Number(beforeBirthday);
  }

  function setupRegSteps(formId, prefix) {
    const form = document.getElementById(formId);
    if (!form) return;
    const pages = [...form.querySelectorAll('.reg-page')];
    const track = form.querySelector('.reg-track');
    const dots = form.querySelector('.reg-dots');
    const stepLabel = form.querySelector('.reg-step-label');
    const birth = document.getElementById(prefix + 'Age');
    const guardianName = document.getElementById(prefix + 'NameGuardian');
    let current = 0;

    form.noValidate = true; // a validação é feita por página, abaixo

    const isMinor = () => {
      const age = ageFrom(birth.value);
      return age !== null && age < 18;
    };
    const visiblePages = () => pages.filter(p => p.dataset.only !== 'minor' || isMinor());

    function showError(page, text) {
      const msg = page.querySelector('.reg-page-msg');
      if (msg) msg.textContent = text || '';
    }

    // Valida os campos da página atual; devolve true se estiver tudo certo.
    function validatePage(page) {
      showError(page, '');
      for (const field of page.querySelectorAll('input, select')) {
        if (!field.checkValidity()) {
          field.reportValidity();
          return false;
        }
      }
      if (page.contains(birth)) {
        const age = ageFrom(birth.value);
        if (age === null || age < 13) {
          showError(page, 'Confira a data de nascimento. A idade mínima é de 13 anos.');
          birth.focus();
          return false;
        }
      }
      if (page.contains(guardianName) && !guardianName.value.trim()) {
        showError(page, 'Informe o nome do responsável.');
        guardianName.focus();
        return false;
      }
      return true;
    }

    function render() {
      const list = visiblePages();
      const index = list.indexOf(pages[current]);
      track.style.transform = `translateX(-${current * 100}%)`;
      pages.forEach((page, i) => {
        page.inert = i !== current;
        page.setAttribute('aria-hidden', String(i !== current));
      });
      dots.innerHTML = list.map((_, i) => `<span class="${i <= index ? 'on' : ''}"></span>`).join('');
      stepLabel.textContent = `${pages[current].dataset.title} · ${index + 1} de ${list.length}`;
    }

    function go(direction) {
      const list = visiblePages();
      const index = list.indexOf(pages[current]);
      const target = list[index + direction];
      if (!target) return;
      current = pages.indexOf(target);
      render();
      const first = target.querySelector('input:not([type=hidden]), select, button');
      if (first && direction > 0) setTimeout(() => first.focus({ preventScroll: true }), 380);
    }

    form.addEventListener('click', event => {
      const btn = event.target.closest('[data-reg-next], [data-reg-back]');
      if (!btn) return;
      if (btn.hasAttribute('data-reg-back')) return go(-1);
      if (validatePage(pages[current])) go(1);
    });

    // Enter numa página intermediária avança em vez de enviar o formulário.
    // Fase de captura: roda antes do salvamento em login.js / login-mobile.js.
    form.addEventListener('submit', event => {
      const list = visiblePages();
      const isLast = list.indexOf(pages[current]) === list.length - 1;
      if (isLast && validatePage(pages[current])) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!isLast && validatePage(pages[current])) go(1);
    }, true);

    birth.addEventListener('change', render);
    render();
  }

  setupRegSteps('profileStep2Form', 'prof');
  setupRegSteps('mProfileStep2Form', 'mProf');
})();
