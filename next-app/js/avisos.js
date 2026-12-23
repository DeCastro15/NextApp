// Next · avisos da liderança publicados pela Home
// Líder, pastor, missionária (e a liderança geral) abrem a janelinha "Novo aviso",
// veem a prévia do card e publicam no feed. Regra do banco: supabase/compartilhado.sql (next_posts).

const NOTICE_TAGS = ['Aviso', 'Evento', 'Lembrete', 'Servir', 'Importante'];
const NOTICE_TITLE_MAX = 80;
const NOTICE_TEXT_MAX = 400;

function canPostNotice() {
  return canManage() || ['lider', 'pastor', 'missionaria', 'admin'].includes(currentUser.role);   // = regra do banco
}

// Quem publicou pode apagar o próprio aviso; a liderança geral apaga qualquer um.
function canDeleteNotice(post) {
  return canManage() || (canPostNotice() && post?.senderId === currentUser.id);
}

function noticeCardHtml({ tag, title, text, time }) {
  return `
    <article class="feed-card">
      <span class="feed-tag">${escapeHtml(tag || 'Aviso')}</span>
      <div>
        <h3>${escapeHtml(title || 'Título do aviso')}</h3>
        <p>${escapeHtml(text || 'O texto do aviso aparece aqui.')}</p>
      </div>
      <span class="feed-time">${escapeHtml(time || 'agora')}</span>
    </article>`;
}

function openNoticeModal() {
  if (!canPostNotice()) return;
  document.getElementById('noticeOverlay')?.remove();
  const box = document.createElement('div');
  box.className = 'ficha-overlay';
  box.id = 'noticeOverlay';
  box.innerHTML = `
    <section class="ficha-modal nx-stack notice-modal" role="dialog" aria-modal="true" aria-labelledby="noticeTitle">
      <header style="display:flex;justify-content:space-between;align-items:center;gap:12px">
        <h2 id="noticeTitle" style="font-size:1.2rem">Novo aviso</h2>
        <button class="ficha-chip" type="button" data-close>Fechar</button>
      </header>
      <form class="panel-form notice-form" id="noticeForm" style="box-shadow:none;padding:0;border:0">
        <label>Tipo
          <select name="tag">${NOTICE_TAGS.map(t => `<option value="${t}">${t}</option>`).join('')}</select>
        </label>
        <label>Título
          <input name="title" type="text" maxlength="${NOTICE_TITLE_MAX}" required placeholder="Ex.: Culto de vigília na sexta" />
        </label>
        <label>Texto
          <textarea name="text" rows="4" maxlength="${NOTICE_TEXT_MAX}" required placeholder="O que a galera precisa saber?"></textarea>
          <small class="notice-count" aria-live="polite">0/${NOTICE_TEXT_MAX}</small>
        </label>
        <div class="notice-preview">
          <p class="eyebrow">Prévia no feed</p>
          <div data-notice-preview>${noticeCardHtml({})}</div>
        </div>
        <button class="primary-button" type="submit">Publicar aviso</button>
        <p class="form-message" role="status" data-notice-message></p>
      </form>
    </section>`;
  document.body.appendChild(box);

  const form = box.querySelector('#noticeForm');
  const preview = box.querySelector('[data-notice-preview]');
  const count = box.querySelector('.notice-count');
  const values = () => ({
    tag: NOTICE_TAGS.includes(form.elements.tag.value) ? form.elements.tag.value : 'Aviso',
    title: form.elements.title.value.trim().slice(0, NOTICE_TITLE_MAX),
    text: form.elements.text.value.trim().slice(0, NOTICE_TEXT_MAX),
  });
  form.oninput = () => {
    preview.innerHTML = noticeCardHtml(values());
    count.textContent = `${form.elements.text.value.length}/${NOTICE_TEXT_MAX}`;
  };

  const close = () => box.remove();
  box.querySelector('[data-close]').onclick = close;
  box.onclick = e => { if (e.target === box) close(); };
  box.onkeydown = e => { if (e.key === 'Escape') close(); };

  form.onsubmit = async e => {
    e.preventDefault();
    const { tag, title, text } = values();
    const message = box.querySelector('[data-notice-message]');
    if (!title || !text) { message.textContent = 'Preencha o título e o texto.'; return; }
    const btn = form.querySelector('[type=submit]');
    btn.disabled = true;
    message.textContent = 'Publicando...';
    try {
      const saved = await saveItem('next_posts', {
        id: `p_${Date.now()}`, tag, title, text,
        senderId: currentUser.id, senderName: currentUser.name, createdAt: Date.now(),
      });
      if (!saved) throw new Error('O aviso não foi publicado. Confira a internet e tente de novo.');
      close();
      renderFeed();
      toast('Aviso publicado no feed. 📣', 'success');
    } catch (err) {
      btn.disabled = false;
      message.textContent = err?.message || 'Não foi possível publicar. Tente de novo.';
    }
  };
  form.elements.title.focus();
}

function deleteNotice(id) {
  const post = getAll('next_posts', []).find(p => p.id === id);
  if (!post || !canDeleteNotice(post)) return;
  showConfirm(`Apagar o aviso "${post.title}"?`, async () => {
    const removed = await dbApi.remove('next_posts', id);
    renderFeed();
    if (!removed) return;
    toast('Aviso apagado.', 'info');
  });
}

// Botão da Home e lixeira dos cards (o feed é redesenhado, por isso o clique é delegado).
(function bindNotices() {
  const btn = document.getElementById('addNoticeBtn');
  if (btn) btn.addEventListener('click', openNoticeModal);
  document.getElementById('feedList')?.addEventListener('click', e => {
    const del = e.target.closest('[data-delete-post]');
    if (del) deleteNotice(del.dataset.deletePost);
  });
})();
