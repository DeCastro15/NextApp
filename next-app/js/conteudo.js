// Next · conteúdos, playlists, planos de leitura, loja e status do culto
// Arquivo carregado por next.html; a ordem dos <script> importa.

function renderContentCards(target, items) {
  const isPlaylist = target === '#playlists';
  const type = isPlaylist ? 'playlists' : 'planos';
  const isManager = canManageContent();
  const el = document.querySelector(target);
  if (!el) return;

  if (!items.length) {
    el.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:40px 20px;color:var(--muted);">
        <div style="font-size:2.5rem;margin-bottom:10px;">${isPlaylist ? '🎵' : '📖'}</div>
        <p style="margin:0;font-size:0.9rem;font-weight:600;">Nenhum conteúdo cadastrado ainda.</p>
        ${isManager ? `<p style="margin:6px 0 0;font-size:0.8rem;">Use o botão <strong>＋ Adicionar</strong> acima para criar o primeiro.</p>` : ''}
      </div>`;
    return;
  }

  el.innerHTML = items
    .map((item) => {
      const accentColor = normalizeContentColor(item.color);
      const progressPct = item.progress || 0;
      const title = escapeHtml(item.title);
      const text = escapeHtml(item.text);
      const tag = escapeHtml(item.tag);
      const emoji = escapeHtml(item.emoji || (isPlaylist ? '🎵' : '📖'));
      const meta = isPlaylist ? escapeHtml(formatPlaylistMeta(item)) : `${item.days || 0} dias de leitura`;
      const provider = isPlaylist ? getPlaylistProvider(item) : null;
      const providerIcon = provider === 'Spotify' ? '🎧' : provider === 'YouTube' ? '▶️' : '';
      const providerBadge = provider && provider !== 'playlist' ? `
        <span style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.55);backdrop-filter:blur(4px);
          color:#fff;font-size:0.65rem;font-weight:800;padding:3px 7px;border-radius:99px;letter-spacing:0.04em;">
          ${providerIcon} ${provider}
        </span>` : '';

      return `
        <article class="content-card" data-content-id="${item.id}"
          style="cursor:pointer;position:relative;overflow:hidden;border-radius:16px;
            transition:transform 200ms,box-shadow 200ms;border:1.5px solid transparent;">
          <!-- Arte / banner -->
          <div class="content-art" style="background:linear-gradient(135deg,${accentColor}44,${accentColor}18);
            border-bottom:2px solid ${accentColor}33;display:flex;align-items:center;
            justify-content:center;min-height:88px;font-size:2.8rem;position:relative;">
            ${emoji}
            ${providerBadge}
          </div>
          <!-- Corpo -->
          <div style="padding:12px 14px 8px;">
            ${item.tag ? `<span style="font-size:0.65rem;font-weight:800;letter-spacing:0.07em;text-transform:uppercase;
              color:${accentColor};margin-bottom:4px;display:block;">${tag}</span>` : ''}
            <h3 style="margin:0 0 4px;font-size:0.93rem;font-weight:800;line-height:1.3;">${title}</h3>
            <p style="margin:0;font-size:0.79rem;line-height:1.5;color:var(--muted);">${text}</p>
            <p style="margin:4px 0 0;font-size:0.71rem;color:${accentColor};font-weight:700;">${meta}</p>
          </div>
          <!-- Progresso -->
          <div style="padding:0 14px ${isManager ? '8px' : '14px'};">
            <div style="height:4px;border-radius:99px;background:var(--line);overflow:hidden;margin-bottom:4px;">
              <span style="width:${progressPct}%;height:100%;display:block;background:${accentColor};
                border-radius:99px;transition:width 600ms;"></span>
            </div>
            <p style="font-size:0.68rem;color:var(--muted);font-weight:700;margin:0;text-align:right;">
              ${progressPct > 0 ? `${progressPct}% concluído` : 'Não iniciado'}
            </p>
          </div>
          <!-- Botões de gestão -->
          ${isManager ? `
            <div style="display:flex;gap:6px;padding:0 10px 10px;">
              <button type="button" data-edit-content="${item.id}" data-content-type="${type}"
                style="flex:1;min-height:30px;border-radius:8px;border:1.5px solid var(--line);
                  background:var(--surface);color:var(--ink);font-size:0.73rem;font-weight:700;
                  cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;
                  transition:border-color 150ms;">
                ✎ Editar
              </button>
              <button type="button" data-delete-content="${item.id}" data-content-type="${type}"
                style="flex:1;min-height:30px;border-radius:8px;border:1.5px solid #fca5a5;
                  background:#fef2f2;color:#dc2626;font-size:0.73rem;font-weight:700;
                  cursor:pointer;display:flex;align-items:center;justify-content:center;gap:4px;
                  transition:background 150ms;">
                🗑 Remover
              </button>
            </div>
          ` : ""}
        </article>
      `;
    })
    .join("");

  // Bind clicks to open modal
  el.querySelectorAll('[data-content-id]').forEach(card => {
    card.addEventListener('mouseenter', () => {
      card.style.transform = 'translateY(-3px)';
      card.style.boxShadow = '0 12px 32px rgba(0,0,0,0.14)';
      card.style.borderColor = 'var(--blue)';
    });
    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      card.style.boxShadow = '';
      card.style.borderColor = 'transparent';
    });
    card.addEventListener('click', (event) => {
      if (event.target.closest('[data-edit-content], [data-delete-content]')) return;
      const id = card.dataset.contentId;
      const item = isPlaylist ? getPlaylists().find(p => p.id === id) : getPlanos().find(p => p.id === id);
      if (!item) return;
      isPlaylist ? openPlaylistModal(item) : openPlanModal(item);
    });
  });

  el.querySelectorAll('[data-edit-content]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      editContentItem(btn.dataset.contentType, btn.dataset.editContent);
    });
  });

  el.querySelectorAll('[data-delete-content]').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      deleteContentItem(btn.dataset.contentType, btn.dataset.deleteContent);
    });
  });
}

// ── Playlist Modal ──────────────────────────────────────
function openPlaylistModal(item) {
  const existing = document.getElementById('contentModalOverlay');
  if (existing) existing.remove();

  const color = normalizeContentColor(item.color);
  const title = escapeHtml(item.title);
  const description = escapeHtml(item.description);
  const emoji = escapeHtml(item.emoji || '🎵');
  const meta = escapeHtml(formatPlaylistMeta(item));
  const provider = getPlaylistProvider(item);
  const playlistUrl = getPlaylistUrl(item);
  const safeUrl = escapeHtml(playlistUrl);
  const actionLabel = provider === 'YouTube' ? 'Assistir no YouTube' : provider === 'Spotify' ? 'Escutar no Spotify' : 'Abrir playlist';

  const overlay = document.createElement('div');
  overlay.id = 'contentModalOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9992;background:rgba(8,12,24,0.82);backdrop-filter:blur(8px);display:grid;place-items:center;padding:16px;animation:overlayIn 220ms ease forwards;';

  overlay.innerHTML = `
    <div style="background:var(--surface);border-radius:24px;width:min(480px,100%);overflow:hidden;box-shadow:0 40px 120px rgba(0,0,0,0.4);animation:modalUp 380ms cubic-bezier(0.16,1,0.3,1) forwards;display:flex;flex-direction:column;max-height:90vh;">
      <!-- Banner colorido -->
      <div style="background:linear-gradient(135deg,${color},${color}88);padding:32px 24px 28px;position:relative;text-align:center;flex-shrink:0;">
        <button id="closeContentModal" type="button" style="position:absolute;top:14px;right:14px;background:rgba(255,255,255,0.2);border:none;width:32px;height:32px;border-radius:50%;cursor:pointer;color:#fff;font-size:1.1rem;display:grid;place-items:center;backdrop-filter:blur(4px);">×</button>
        <div style="font-size:3.5rem;margin-bottom:12px;filter:drop-shadow(0 4px 12px rgba(0,0,0,0.3));">${emoji}</div>
        <h2 style="margin:0 0 6px;font-family:'Syne',sans-serif;font-weight:900;font-size:1.4rem;color:#fff;letter-spacing:-0.02em;">${title}</h2>
        <p style="margin:0;color:rgba(255,255,255,0.8);font-size:0.84rem;font-weight:600;">${meta}</p>
      </div>
      <!-- Corpo com scroll -->
      <div style="padding:20px 22px 16px;overflow-y:auto;flex:1;">
        <p style="margin:0 0 16px;font-size:0.93rem;line-height:1.65;color:var(--ink);">${description}</p>
        <div style="background:var(--soft);border-radius:12px;padding:14px;display:flex;align-items:center;gap:12px;border:1px solid var(--line);">
          <div style="font-size:1.5rem;">🎧</div>
          <div>
            <p style="margin:0;font-size:0.82rem;font-weight:800;color:var(--ink);">Disponível no ${provider}</p>
            <p style="margin:2px 0 0;font-size:0.75rem;color:var(--muted);">Toque no botão para abrir a playlist</p>
          </div>
        </div>
        ${item.progress > 0 ? `
          <div style="margin-top:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span style="font-size:0.80rem;font-weight:700;color:var(--muted);">Seu progresso</span>
              <span style="font-size:0.80rem;font-weight:800;color:${color};">${item.progress}%</span>
            </div>
            <div style="height:6px;border-radius:99px;background:var(--line);overflow:hidden;">
              <div style="width:${item.progress}%;height:100%;background:${color};border-radius:99px;transition:width 800ms 200ms;"></div>
            </div>
          </div>` : ''}
      </div>
      <!-- Botão dentro do modal, no fundo, sem position:absolute -->
      <div style="padding:12px 22px 20px;flex-shrink:0;">
        <a href="${safeUrl}" target="_blank" rel="noopener" style="
          display:flex;align-items:center;justify-content:center;gap:8px;
          min-height:50px;border-radius:12px;background:${color};
          color:#fff;font-family:'Syne',sans-serif;font-weight:900;font-size:0.95rem;
          text-decoration:none;letter-spacing:0.02em;
          box-shadow:0 8px 24px ${color}55;
          transition:transform 150ms,box-shadow 150ms;
          --hover-shadow:0 12px 32px ${color}66;
          " class="hover-lift hover-glow">
          🎵 ${actionLabel}
        </a>
      </div>
    </div>
  `;

  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  overlay.querySelector('#closeContentModal')?.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);
}

// ── Plan Modal ──────────────────────────────────────────
function openPlanModal(item) {
  const existing = document.getElementById('contentModalOverlay');
  if (existing) existing.remove();

  const color = normalizeContentColor(item.color, "#f59e0b");
  const title = escapeHtml(item.title);
  const description = escapeHtml(item.description);
  const emoji = escapeHtml(item.emoji || "📖");
  const tag = escapeHtml(item.tag || "Plano");
  const versesHTML = (item.verses || []).map(v => `
    <div style="display:flex;gap:12px;padding:12px;border-radius:10px;background:var(--soft);border:1px solid var(--line);margin-bottom:8px;align-items:flex-start;">
      <div style="width:28px;height:28px;border-radius:8px;background:${color};display:grid;place-items:center;flex-shrink:0;font-size:0.72rem;font-weight:900;color:#fff;">${v.day}</div>
      <div>
        <p style="margin:0;font-size:0.88rem;font-weight:800;color:var(--ink);">${escapeHtml(v.theme)}</p>
        <p style="margin:2px 0 0;font-size:0.78rem;color:${color};font-weight:700;">📖 ${escapeHtml(v.ref)}</p>
      </div>
    </div>
  `).join('');

  const overlay = document.createElement('div');
  overlay.id = 'contentModalOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:9992;background:rgba(8,12,24,0.82);backdrop-filter:blur(8px);display:grid;place-items:center;padding:16px;animation:overlayIn 220ms ease forwards;';

  overlay.innerHTML = `
    <div style="background:var(--surface);border-radius:24px;width:min(480px,100%);overflow:hidden;box-shadow:0 40px 120px rgba(0,0,0,0.4);animation:modalUp 380ms cubic-bezier(0.16,1,0.3,1) forwards;display:flex;flex-direction:column;max-height:90vh;">
      <!-- Banner -->
      <div style="background:linear-gradient(135deg,${color},${color}88);padding:28px 24px 24px;position:relative;flex-shrink:0;">
        <button id="closeContentModal" type="button" style="position:absolute;top:14px;right:14px;background:rgba(255,255,255,0.2);border:none;width:32px;height:32px;border-radius:50%;cursor:pointer;color:#fff;font-size:1.1rem;display:grid;place-items:center;">×</button>
        <span style="display:inline-block;font-size:0.68rem;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;background:rgba(255,255,255,0.2);color:#fff;border-radius:99px;padding:3px 10px;margin-bottom:10px;">${tag}</span>
        <h2 style="margin:0 0 6px;font-family:'Syne',sans-serif;font-weight:900;font-size:1.35rem;color:#fff;letter-spacing:-0.02em;">${emoji} ${title}</h2>
        <p style="margin:0;color:rgba(255,255,255,0.8);font-size:0.83rem;font-weight:600;">${item.days} dias de leitura</p>
      </div>
      <!-- Scroll body -->
      <div style="padding:18px 20px 16px;overflow-y:auto;flex:1;">
        <p style="margin:0 0 16px;font-size:0.92rem;line-height:1.65;color:var(--ink);">${description}</p>
        
        ${item.progress > 0 ? `
          <div style="background:${color}11;border:1px solid ${color}33;border-radius:12px;padding:12px 14px;margin-bottom:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <span style="font-size:0.80rem;font-weight:800;color:var(--ink);">Progresso atual</span>
              <span style="font-size:0.80rem;font-weight:900;color:${color};">${item.progress}%</span>
            </div>
            <div style="height:6px;border-radius:99px;background:var(--line);overflow:hidden;">
              <div style="width:${item.progress}%;height:100%;background:${color};border-radius:99px;"></div>
            </div>
          </div>` : ''}

        <p style="margin:0 0 10px;font-size:0.78rem;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--muted);">Versículos do plano</p>
        ${versesHTML || '<p style="color:var(--muted);font-size:0.88rem;">Versículos em breve.</p>'}
      </div>
      <!-- Botão dentro do modal, no fundo, sem position:absolute -->
      <div style="padding:12px 20px 20px;flex-shrink:0;">
        <button type="button" id="planStartBtn" style="
          width:100%;min-height:50px;border-radius:12px;border:none;background:${color};
          color:#fff;font-family:'Syne',sans-serif;font-weight:900;font-size:0.95rem;cursor:pointer;
          box-shadow:0 8px 24px ${color}55;letter-spacing:0.02em;transition:transform 150ms;
          " class="hover-lift">
          📖 Iniciar Plano
        </button>
      </div>
    </div>
  `;

  overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
  overlay.querySelector('#closeContentModal')?.addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);

  overlay.querySelector('#planStartBtn')?.addEventListener('click', function() {
    this.textContent = '✓ Plano iniciado! Bons estudos 🙏';
    this.style.background = '#10b981';
    this.disabled = true;
  });
}

function contentCollectionForType(type) {
  return CONTENT_COLLECTIONS[type === "planos" ? "planos" : "playlists"];
}

function getContentListByType(type) {
  return type === "planos" ? getPlanos() : getPlaylists();
}

function getContentItemByType(type, id) {
  return getContentListByType(type).find((item) => item.id === id) || null;
}

function renderContentAdminPanel() {
  const panel = document.querySelector("#contentAdminPanel");
  const addBtn = document.querySelector("#contentAddBtn");
  if (!panel) return;
  const canManage = canManageContent();
  // Painel fica fechado por padrão; botão "+ Adicionar" abre ele
  if (addBtn) addBtn.classList.toggle("hidden", !canManage);
  // Se não tem permissão, esconde e fecha
  if (!canManage) {
    panel.classList.add("hidden");
  }
  updateContentFormFields();
}

function renderContent() {
  renderContentAdminPanel();
  renderContentCards("#playlists", getPlaylists());
  renderContentCards("#planos", getPlanos());
  // Bind botão "Adicionar" — clona o elemento para limpar listeners antigos
  const addBtnOrig = document.querySelector("#contentAddBtn");
  if (addBtnOrig) {
    const addBtn = addBtnOrig.cloneNode(true);
    addBtnOrig.parentNode.replaceChild(addBtn, addBtnOrig);
    addBtn.addEventListener("click", () => {
      const panel = document.querySelector("#contentAdminPanel");
      const isHidden = panel.classList.contains("hidden");
      if (isHidden) {
        resetContentForm();
        panel.classList.remove("hidden");
        panel.scrollIntoView({ behavior: "smooth", block: "start" });
        addBtn.textContent = "✕ Fechar";
      } else {
        panel.classList.add("hidden");
        addBtn.innerHTML = '<span style="font-size:1.1rem;line-height:1;">＋</span> Adicionar';
      }
    });
  }
  // Bind cancel
  const cancelBtn = document.querySelector("#contentCancelBtn");
  if (cancelBtn && !cancelBtn._bound) {
    cancelBtn._bound = true;
    cancelBtn.addEventListener("click", () => {
      const panel = document.querySelector("#contentAdminPanel");
      const addBtn = document.querySelector("#contentAddBtn");
      panel.classList.add("hidden");
      if (addBtn) addBtn.innerHTML = '<span style="font-size:1.1rem;line-height:1;">＋</span> Adicionar';
      resetContentForm();
    });
  }
  // Sync color picker <-> text input
  const picker = document.querySelector("#contentColorPicker");
  const colorText = document.querySelector("#contentColor");
  if (picker && colorText && !picker._bound) {
    picker._bound = true;
    picker.addEventListener("input", () => { colorText.value = picker.value; });
    colorText.addEventListener("input", () => {
      if (/^#[0-9a-f]{6}$/i.test(colorText.value)) picker.value = colorText.value;
    });
  }
  // Bind verses counter
  const versesTA = document.querySelector("#contentVerses");
  if (versesTA && !versesTA._bound) {
    versesTA._bound = true;
    versesTA.addEventListener("input", updateVersesCount);
  }
  // Bind playlist URL preview
  const urlInput = document.querySelector("#contentPlaylistUrl");
  if (urlInput && !urlInput._bound) {
    urlInput._bound = true;
    let previewTimeout;
    urlInput.addEventListener("input", () => {
      clearTimeout(previewTimeout);
      previewTimeout = setTimeout(() => updatePlaylistPreview(urlInput.value), 800);
    });
  }
  // Bind type selector
  const typeSelect = document.querySelector("#contentType");
  if (typeSelect && !typeSelect._bound) {
    typeSelect._bound = true;
    typeSelect.addEventListener("change", updateContentFormFields);
  }
  // Bind form submit
  const form = document.querySelector("#contentManageForm");
  if (form && !form._bound) {
    form._bound = true;
    form.addEventListener("submit", saveContentItem);
  }
}

function updateVersesCount() {
  const ta = document.querySelector("#contentVerses");
  const counter = document.querySelector("#versesCount");
  if (!ta || !counter) return;
  const count = parsePlanVerses(ta.value).length;
  counter.textContent = count === 0 ? "0 versículos adicionados" : `${count} versículo${count > 1 ? "s" : ""} adicionado${count > 1 ? "s" : ""}`;
  counter.style.color = count > 0 ? "#10b981" : "var(--muted)";
}

function updatePlaylistPreview(url) {
  const preview = document.querySelector("#contentPlaylistPreview");
  const hint = document.querySelector("#contentUrlHint");
  if (!preview) return;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.replace(/^www\./, "");
    // Spotify
    if (host.includes("spotify.com") && (url.includes("/playlist/") || url.includes("/album/"))) {
      const parts = parsed.pathname.split("/").filter(Boolean);
      const id = parts[parts.length - 1];
      preview.style.display = "block";
      preview.innerHTML = `<iframe style="border-radius:12px;width:100%;height:152px;border:none;" src="https://open.spotify.com/embed/${parts[parts.length - 2]}/${id}?utm_source=generator&theme=0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
      if (hint) hint.textContent = "✓ Playlist do Spotify detectada";
      if (hint) hint.style.color = "#10b981";
      return;
    }
    // YouTube playlist
    if ((host.includes("youtube.com") || host === "youtu.be")) {
      const listId = parsed.searchParams.get("list");
      const videoId = parsed.searchParams.get("v") || (host === "youtu.be" ? parsed.pathname.slice(1) : null);
      const embedId = listId ? `videoseries?list=${listId}` : (videoId ? videoId : null);
      if (embedId) {
        preview.style.display = "block";
        preview.innerHTML = `<iframe style="border-radius:12px;width:100%;height:180px;border:none;" src="https://www.youtube.com/embed/${embedId}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>`;
        if (hint) hint.textContent = "✓ Vídeo/playlist do YouTube detectado";
        if (hint) hint.style.color = "#10b981";
        return;
      }
    }
  } catch (e) { /* invalid URL */ }
  preview.style.display = "none";
  preview.innerHTML = "";
  if (hint) hint.textContent = "Cole um link do Spotify ou YouTube para ver a prévia.";
  if (hint) hint.style.color = "var(--muted)";
}

function updateContentFormFields() {
  const type = document.querySelector("#contentType")?.value || "playlists";
  const playlistFields = document.querySelector("#contentPlaylistFields");
  const planFields = document.querySelector("#contentPlanFields");
  if (playlistFields) playlistFields.style.display = type === "playlists" ? "grid" : "none";
  if (planFields) planFields.style.display = type === "planos" ? "grid" : "none";
  // Sync default emoji / color
  const emojiInput = document.querySelector("#contentEmoji");
  const colorInput = document.querySelector("#contentColor");
  const picker = document.querySelector("#contentColorPicker");
  if (emojiInput && !emojiInput.value) emojiInput.placeholder = type === "planos" ? "📖" : "🎵";
  const defaultColor = type === "planos" ? "#f59e0b" : "#2f73f8";
  if (colorInput && !colorInput.value) { colorInput.placeholder = defaultColor; }
  if (colorInput && colorInput.value && picker) picker.value = normalizeContentColor(colorInput.value, defaultColor);
}

function resetContentForm(clearMessage = true) {
  const form = document.querySelector("#contentManageForm");
  if (!form) return;
  form.reset();
  document.querySelector("#contentItemId").value = "";
  document.querySelector("#contentOriginalType").value = "";
  document.querySelector("#contentFormTitle").textContent = "✦ Adicionar conteúdo";
  document.querySelector("#contentCancelBtn").style.display = "none";
  const colorInput = document.querySelector("#contentColor");
  const picker = document.querySelector("#contentColorPicker");
  if (colorInput) colorInput.value = "#2f73f8";
  if (picker) picker.value = "#2f73f8";
  // Clear preview
  const preview = document.querySelector("#contentPlaylistPreview");
  if (preview) { preview.style.display = "none"; preview.innerHTML = ""; }
  const hint = document.querySelector("#contentUrlHint");
  if (hint) { hint.textContent = "Cole um link do Spotify ou YouTube para ver a prévia."; hint.style.color = "var(--muted)"; }
  // Clear verse counter
  const counter = document.querySelector("#versesCount");
  if (counter) { counter.textContent = "0 versículos adicionados"; counter.style.color = "var(--muted)"; }
  if (clearMessage) document.querySelector("#contentAdminMessage").textContent = "";
  updateContentFormFields();
}

async function saveContentItem(event) {
  event.preventDefault();
  if (!canManage()) return;
  const form = event.currentTarget;
  let record;

  const type = document.querySelector("#contentType").value;
  const originalType = document.querySelector("#contentOriginalType").value;
  const id = document.querySelector("#contentItemId").value;
  const title = cleanContentText(document.querySelector("#contentTitle").value, 120);
  const text = cleanContentText(document.querySelector("#contentText").value, 180);
  const description = cleanContentText(document.querySelector("#contentDescription").value, 900);
  const emoji = cleanContentText(document.querySelector("#contentEmoji").value, 8) || (type === "planos" ? "📖" : "🎵");
  const color = normalizeContentColor(document.querySelector("#contentColor").value, type === "planos" ? "#f59e0b" : "#2f73f8");
  const message = document.querySelector("#contentAdminMessage");
  const existing = id ? getContentItemByType(originalType || type, id) : null;
  const itemId = id || `content_${Date.now()}`;
  const markOriginalAsDeleted = () => {
    if (id && originalType && originalType !== type) {
      saveItem(contentCollectionForType(originalType), { id, deleted: true, updatedAt: Date.now() });
    }
  };

  if (!title || !text || !description) {
    message.textContent = "Preencha título, chamada e descrição.";
    return;
  }

  if (type === "playlists") {
    const url = document.querySelector("#contentPlaylistUrl").value.trim();
    if (!isAcceptedPlaylistUrl(url)) {
      message.textContent = "Informe um link válido do Spotify ou YouTube.";
      return;
    }

    const tracks = Number(document.querySelector("#contentTracks").value) || 0;
    const duration = cleanContentText(document.querySelector("#contentDuration").value, 40);
    record = {
      ...existing,
      id: itemId,
      title,
      text,
      description,
      emoji,
      color,
      url,
      spotifyUrl: url.includes("spotify.com") ? url : "",
      youtubeUrl: url.includes("youtube.com") || url.includes("youtu.be") ? url : "",
      tracks,
      duration,
      progress: existing?.progress || 0,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
      deleted: false,
    };
  } else {
    const verses = parsePlanVerses(document.querySelector("#contentVerses").value);
    const tag = cleanContentText(document.querySelector("#contentPlanTag").value, 60) || "Plano";
    if (!verses.length) {
      message.textContent = "Adicione ao menos um versículo do plano.";
      return;
    }

    record = {
      ...existing,
      id: itemId,
      title,
      text,
      description,
      emoji,
      color,
      tag,
      verses,
      days: verses.length,
      progress: existing?.progress || 0,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
      deleted: false,
    };
  }

  if (!(await submitWrite(form, message, () => saveItem(contentCollectionForType(type), record)))) return;
  markOriginalAsDeleted();
  renderContent();
  resetContentForm(false);
  const verb = id ? "atualizado" : "cadastrado";
  message.textContent = `✓ Conteúdo ${verb} com sucesso!`;
  message.style.color = "#10b981";
  toast(`Conteúdo ${verb}! 🎉`, "success", 3000);
  // Close panel after 1.5s
  setTimeout(() => {
    const panel = document.querySelector("#contentAdminPanel");
    const addBtn = document.querySelector("#contentAddBtn");
    if (panel) panel.classList.add("hidden");
    if (addBtn) addBtn.innerHTML = '<span style="font-size:1.1rem;line-height:1;">＋</span> Adicionar';
  }, 1500);
}

function editContentItem(type, id) {
  const item = getContentItemByType(type, id);
  if (!item || !canManageContent()) return;

  const panel = document.querySelector("#contentAdminPanel");
  const addBtn = document.querySelector("#contentAddBtn");

  // Open panel
  if (panel) panel.classList.remove("hidden");
  if (addBtn) addBtn.innerHTML = '✕ Fechar';

  document.querySelector("#contentFormTitle").textContent = "✎ Editar conteúdo";
  document.querySelector("#contentItemId").value = item.id;
  document.querySelector("#contentOriginalType").value = type;
  document.querySelector("#contentType").value = type;
  document.querySelector("#contentTitle").value = item.title || "";
  document.querySelector("#contentText").value = item.text || "";
  document.querySelector("#contentDescription").value = item.description || "";
  document.querySelector("#contentEmoji").value = item.emoji || "";
  const color = normalizeContentColor(item.color, type === "planos" ? "#f59e0b" : "#2f73f8");
  document.querySelector("#contentColor").value = color;
  const picker = document.querySelector("#contentColorPicker");
  if (picker) picker.value = color;
  document.querySelector("#contentPlaylistUrl").value = getPlaylistUrl(item);
  document.querySelector("#contentTracks").value = item.tracks || "";
  document.querySelector("#contentDuration").value = item.duration || "";
  document.querySelector("#contentPlanTag").value = item.tag || "";
  document.querySelector("#contentVerses").value = formatPlanVersesInput(item);
  document.querySelector("#contentCancelBtn").style.display = "inline-flex";
  document.querySelector("#contentAdminMessage").textContent = "";
  updateContentFormFields();
  updateVersesCount();
  // Show playlist preview if editing playlist
  if (type === "playlists") {
    const url = getPlaylistUrl(item);
    if (url) updatePlaylistPreview(url);
  }
  panel?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function deleteContentItem(type, id) {
  const item = getContentItemByType(type, id);
  if (!item || !canManageContent()) return;

  showConfirm(`Remover "${item.title}"?`, () => {
    saveItem(contentCollectionForType(type), {
      ...item,
      id,
      deleted: true,
      updatedAt: Date.now(),
    });
    if (document.querySelector("#contentItemId")?.value === id) resetContentForm();
    renderContent();
    toast("Conteúdo removido.", "info", 3000);
  });
}

function canManageShop() {
  return canManage();
}

function renderShop() {
  const isManager = canManageShop();
  
  const adminPanel = document.querySelector("#shopAdminPanel");
  if (adminPanel) {
    adminPanel.classList.toggle("hidden", !isManager);
  }

  const products = getProducts();
  document.querySelector("#shopGrid").innerHTML = !products.length
    ? '<p class="safety-note">Nenhum produto na loja por enquanto.</p>'
    : products.map(
      (product) => {
        const styleArt = product.image 
          ? `background-image: url('${product.image}'); background-size: cover; background-position: center;` 
          : '';
          
        return `
          <article class="shop-card" style="display: flex; flex-direction: column; justify-content: space-between;">
            <div class="shop-art" style="${styleArt}"></div>
            <div style="flex-grow: 1; margin-top: 12px;">
              <h3>${escapeHtml(product.title)}</h3>
              <p style="margin: 4px 0 8px; font-size: 0.88rem;">${escapeHtml(product.text)}</p>
              <small style="display: block; color: var(--muted); font-weight: 700;">Estoque: ${product.quantity ?? 0} un</small>
            </div>
            <div class="shop-card-footer" style="margin-top: 14px;">
              <strong>${escapeHtml(product.price)}</strong>
              ${isManager ? `
                <div class="shop-card-actions">
                  <button class="ghost-button" type="button" data-edit-product="${product.id}" style="padding: 4px 8px; min-height: 28px; font-size: 0.75rem;">Editar</button>
                  <button class="ghost-button" type="button" data-delete-product="${product.id}" style="padding: 4px 8px; min-height: 28px; font-size: 0.75rem; color: #dc2626; border-color: #fca5a5; background: #fef2f2;">Remover</button>
                </div>
              ` : ""}
            </div>
          </article>
        `;
      }
    )
    .join("");
}

function renderCultStatus() {
  const status = getValue("next_cult_status", "inativo");
  const readable = status === "inativo" ? "Culto Inativo" : status;
  
  const statusText = {
    inativo: "Quando a liderança iniciar o culto, acompanhe os estágios por aqui.",
    Louvor: "A juventude está adorando! 🎶",
    "Pregação": "Momento da palavra. Pegue sua bíblia! 📖",
    Apelo: "Momento de oração e resposta à palavra. 🙏",
    Finalizado: "O culto de hoje encerrou. Uma ótima semana! ✨",
  };

  const icons = {
    Louvor: "🎵",
    "Pregação": "📖",
    Apelo: "🙏",
    Finalizado: "✅"
  };

  document.querySelector("#currentStage").textContent = readable;
  document.querySelector(".sidebar-footer span:last-child").textContent = 
    status === "inativo" || status === "Finalizado" ? "Culto Next inativo" : "Culto Next ativo";
  
  document.querySelector("#cultStatusTitle").textContent = readable;
  document.querySelector("#cultStatusText").textContent = statusText[status] || statusText.inativo;
  document.querySelector("#cultRoleHint").textContent = canManage() ? "Controle Liderança" : "Somente leitura";

  const timelineStages = cultStages.filter(s => s !== "inativo");
  const currentIndex = timelineStages.indexOf(status);
  
  document.querySelector("#cultTimelineContainer").innerHTML = timelineStages.map((stage, index) => {
    let stateClass = "";
    if (status === "Finalizado") {
      stateClass = "done";
    } else if (index < currentIndex) {
      stateClass = "done";
    } else if (index === currentIndex) {
      stateClass = "active";
    }
    
    return `
      <div class="timeline-step ${stateClass}">
        <div class="step-icon">${stateClass === "done" ? "✓" : icons[stage]}</div>
        <h4>${stage}</h4>
      </div>
    `;
  }).join("");

  const controlsContainer = document.querySelector("#cultStatusOptions");
  if (canManage()) {
    controlsContainer.style.display = "grid";
    controlsContainer.innerHTML = `<p class="eyebrow" style="text-align: center;">Painel de Controle</p>` + 
      cultStages.map((stage) => `
        <button class="status-option ${stage === status ? "active" : ""}" type="button" data-stage="${stage}"
          aria-label="Marcar como: ${stage === "inativo" ? "Inativo" : stage}" aria-pressed="${stage === status}">
          ${stage === "inativo" ? "Inativo" : stage}
        </button>
      `).join("");
  } else {
    controlsContainer.style.display = "none";
  }
}

function leaderAvatarHtml(leader, className = "leader-avatar") {
  const photo = leaderPhotoFor(leader);
  if (photo) {
    return `<span class="${className} has-photo" aria-hidden="true"><img src="${escapeHtml(photo)}" alt="" /></span>`;
  }
  return `<span class="${className}">${escapeHtml(initials(leader?.name || ""))}</span>`;
}

