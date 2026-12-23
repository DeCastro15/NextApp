// Next · janelinhas "Adicionar produto" (Loja) e "Adicionar evento" (Agenda)
// Líder, pastor, missionária e liderança geral publicam (mesma regra dos avisos). Cada um edita e
// apaga o que publicou; a liderança geral, qualquer um. Regras do banco: supabase/loja-agenda.sql.

const PRODUCT_IMAGE_MAX_PX = 900;

function canEditPublished(item) {
  return canManage() || (canPostNotice() && !!item?.senderId && item.senderId === currentUser.id);
}

function applyPublishButtons() {
  ['addProductBtn', 'addEventBtn'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.hidden = !canPostNotice();
  });
}

// Só imagem embutida ou https: o endereço vai dentro de um style.
function safeImageUrl(url) {
  return /^(data:image\/[a-z+]+;base64,[\w+/=]+|https:\/\/[^\s'"()<>\\]+)$/i.test(url || '') ? url : '';
}

// Fotos de celular passam do limite do banco: reduz antes de salvar.
function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const ratio = Math.min(1, PRODUCT_IMAGE_MAX_PX / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';   // fundo transparente viraria preto no JPEG
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function publishModal(id, title, body, firstField) {
  const modal = youthModal(id, title, body);
  modal.box.classList.add('modal-rise');
  const form = modal.box.querySelector('form');
  form.elements[firstField].focus({ preventScroll: true });
  return { ...modal, form, msg: form.querySelector('[data-msg]') };
}

function openProductModal(productId = '') {
  const product = productId ? getProducts().find(p => p.id === productId) : null;
  if (productId ? !canEditPublished(product) : !canPostNotice()) return;
  let image = safeImageUrl(product?.image);
  const { box, close, form, msg } = publishModal('productModal', product ? 'Editar produto' : 'Adicionar produto', `
    <form class="panel-form youth-form modal-form">
      <label class="product-drop">
        <input type="file" name="image" accept="image/*" class="file-input-hidden" />
        <span class="product-drop-art" data-art></span>
        <span class="product-drop-label" data-art-label></span>
      </label>
      <label class="ficha-field">Nome do produto<input type="text" name="title" maxlength="80" required placeholder="Camiseta Next" value="${escapeHtml(product?.title || '')}" /></label>
      <div class="field-grid">
        <label class="ficha-field">Preço<input type="text" name="price" maxlength="30" required placeholder="R$ 49,90" value="${escapeHtml(product?.price || '')}" /></label>
        <label class="ficha-field">Quantidade em estoque<input type="number" name="quantity" min="0" required placeholder="15" value="${escapeHtml(product ? product.quantity ?? 0 : '')}" /></label>
      </div>
      <label class="ficha-field">Descrição<textarea name="text" rows="3" maxlength="400" required placeholder="Modelo, tamanho ou cor">${escapeHtml(product?.text || '')}</textarea></label>
      <button class="primary-button" type="submit">${product ? 'Salvar alterações' : 'Adicionar à loja'}</button>
      <p class="form-message" role="status" data-msg></p>
    </form>`, 'title');
  const showImage = () => {
    box.querySelector('[data-art]').style.backgroundImage = image ? `url("${image}")` : '';
    box.querySelector('[data-art-label]').textContent = image ? 'Trocar foto' : '📷 Escolher foto (opcional)';
  };
  showImage();
  let reading = null;
  form.elements.image.onchange = () => {
    const file = form.elements.image.files[0];
    if (!file) return;
    msg.textContent = '';
    reading = shrinkImage(file).then(data => { image = data; showImage(); })
      .catch(() => { msg.textContent = 'Não foi possível abrir essa imagem. Tente outra foto.'; });
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const { title, price, quantity, text } = Object.fromEntries(new FormData(form));
    if (!title.trim() || !price.trim()) { msg.textContent = 'Preencha o nome e o preço.'; return; }
    const saved = await submitWrite(form, msg, async () => {
      await reading;
      return saveItem('next_products', {
        id: product?.id || `prod_${Date.now()}`,
        title: title.trim(), price: price.trim(), quantity: parseInt(quantity, 10) || 0, text: text.trim(), image,
        available: true,
        ...(product ? {} : { senderId: currentUser.id, createdAt: Date.now() }),
      });
    });
    if (!saved) return;
    close();
    renderShop();
    toast(product ? 'Produto atualizado.' : 'Produto adicionado à loja! 🛍️', 'success');
  };
}

function openEventModal() {
  if (!canPostNotice()) return;
  const month = agendaMonthStart();
  const today = todayIso();
  const start = isoLocal(month).slice(0, 7) === today.slice(0, 7) ? today : isoLocal(month);
  const { close, form, msg } = publishModal('eventModal', 'Adicionar evento', `
    <form class="panel-form youth-form modal-form">
      <label class="ficha-field">Nome do evento<input type="text" name="title" maxlength="80" required placeholder="Ex.: Noite de louvor" /></label>
      <div class="field-grid">
        <label class="ficha-field">Data<input type="date" name="date" value="${start}" required /></label>
        <label class="ficha-field">Horário<input type="time" name="time" value="19:00" required /></label>
      </div>
      <label class="ficha-field">Local<input type="text" name="location" maxlength="120" value="${EVENT_PLACE}" required /></label>
      <label class="ficha-field">Quem vê<select name="audience">${eventAudienceOptionsHtml()}</select></label>
      <label class="ficha-field">Detalhes (opcional)<textarea name="detail" rows="3" maxlength="600" placeholder="O que a galera precisa saber?"></textarea></label>
      <button class="primary-button" type="submit">Adicionar à agenda</button>
      <p class="form-message" role="status" data-msg></p>
    </form>`, 'title');
  form.onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(form));
    if (!v.title.trim()) { msg.textContent = 'Escreva o nome do evento.'; return; }
    const item = eventRecord({ ...v, iso: v.date, time: v.time.replace(':', 'h').replace(/h00$/, 'h') });
    if (!(await submitWrite(form, msg, () => saveItem('next_events', item)))) return;
    close();
    agendaState.selectedId = item.id;
    showAgendaMonth(new Date(v.date + 'T12:00:00'));
    renderHeroNext();
    toast('Evento adicionado à agenda! 📅', 'success');
  };
}

document.getElementById('addProductBtn')?.addEventListener('click', () => openProductModal());
document.getElementById('addEventBtn')?.addEventListener('click', openEventModal);
