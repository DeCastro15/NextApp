// Next · olhinho para mostrar ou esconder a senha
// Usado no login, no cadastro, na troca de senha e em "Criar nova senha".
(function () {
  const icon = (paths) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const EYE = icon('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>');
  const EYE_OFF = icon('<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24"/><path d="M1 1l22 22"/>');

  function addEye(input) {
    if (input.dataset.eye || input.classList.contains('has-eye')) return;   // já tem
    input.dataset.eye = '1';
    // No celular o campo já fica numa caixa própria, com o cadeado; nos demais, cria uma.
    let wrap = input.closest('.m-input-wrap');
    if (!wrap) {
      wrap = document.createElement('span');
      wrap.style.cssText = 'position:relative;display:block;width:100%';
      input.replaceWith(wrap);
      wrap.append(input);
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.cssText = 'position:absolute;right:2px;top:50%;transform:translateY(-50%);width:44px;height:44px;min-height:0;'
      + 'display:grid;place-items:center;padding:0;margin:0;border:0;background:none;box-shadow:none;color:#6b7280;cursor:pointer';
    input.style.setProperty('padding-right', '48px', 'important');
    const paint = () => {
      const visible = input.type === 'text';
      btn.innerHTML = visible ? EYE_OFF : EYE;
      btn.setAttribute('aria-label', visible ? 'Esconder senha' : 'Mostrar senha');
    };
    btn.addEventListener('click', () => {
      input.type = input.type === 'password' ? 'text' : 'password';
      paint();
      input.focus();
    });
    paint();
    wrap.append(btn);
  }

  // Chame de novo para campos criados depois (ex.: janela de trocar senha).
  window.addPasswordEyes = (root = document) => root.querySelectorAll('input[type="password"]').forEach(addEye);
  window.addPasswordEyes();
})();
