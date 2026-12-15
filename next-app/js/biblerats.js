// Next · BibleRats (feed de fotos diárias)
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ══════════════════════════════════════════════════
//  BIBLERATS — feed de fotos diárias
// ══════════════════════════════════════════════════

const BR_COLLECTION = 'next_biblerats_posts';
let brPhotoBase64 = '';

function cleanOldBRPosts() {
  if (currentUser.role === 'responsavel') return;
  const DAYS = 30;
  const cutoff = Date.now() - DAYS * 86400000;
  const posts = getBRPosts();
  const before = posts.length;
  const fresh = posts.filter(p => p.createdAt > cutoff);

  if (fresh.length < before) {
    localStorage.setItem(BR_COLLECTION, JSON.stringify(fresh));
    console.info(`[BibleRats] ${before - fresh.length} posts antigos removidos.`);
  }
}

function getBRPosts() {
  if (currentUser.role === 'responsavel') return [];
  return getAll(BR_COLLECTION, []).sort((a, b) => b.createdAt - a.createdAt);
}

function brTodayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
}

function brCurrentUserPostedToday() {
  const today = brTodayKey();
  return getBRPosts().some(p => p.userId === currentUser.id && p.dayKey === today);
}

function brRelativeTime(ts) {
  const diff = Math.floor((Date.now() - ts) / 1000);
  if (diff < 60)   return 'agora mesmo';
  if (diff < 3600) return `${Math.floor(diff/60)}min`;
  if (diff < 86400) return `${Math.floor(diff/3600)}h`;
  return `${Math.floor(diff/86400)}d`;
}

function getBRStreak(userId) {
  const posts = getBRPosts().filter(p => p.userId === userId);
  if (!posts.length) return 0;

  const dayKeys = new Set(posts.map(p => p.dayKey));
  let streak = 0;
  const d = new Date();

  // Começa de hoje e vai voltando
  for (let i = 0; i < 365; i++) {
    const key = `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
    if (dayKeys.has(key)) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function renderBRStories() {
  if (currentUser.role === 'responsavel') return;
  const el = document.getElementById('brStoriesRow');
  if (!el) return;

  const today = brTodayKey();
  const users = getUsers();
  const posts = getBRPosts();

  // Usuários que postaram hoje
  const postedToday = new Set(
    posts.filter(p => p.dayKey === today).map(p => p.userId)
  );

  const iPosted = postedToday.has(currentUser.id);
  const myStreak = getBRStreak(currentUser.id);

  const stories = users
    .filter(u => postedToday.has(u.id))
    .slice(0, 12);

  // Avatar do usuário atual (primeiro, com anel diferente)
  const myRing = iPosted
    ? 'border:2.5px solid var(--blue);'
    : 'border:2.5px dashed #94a3b8;';

  el.innerHTML = `
    <button type="button" id="brMyStory" style="
      display:flex; flex-direction:column; align-items:center; gap:5px;
      background:none; border:none; cursor:pointer; flex-shrink:0;">
      <div style="position:relative;">
        <div class="br-my-avatar" style="
          width:52px; height:52px; border-radius:50%; ${myRing}
          background:var(--ink); color:#fff; display:grid; place-items:center;
          font-family:var(--font-body); font-weight:800; font-size:0.9rem;
          box-shadow:0 2px 8px rgba(0,0,0,0.15);">
          ${iPosted ? '✓' : '+'}
        </div>
        ${myStreak >= 2 ? `
          <span style="
            position:absolute; bottom:-4px; left:50%; transform:translateX(-50%);
            background:#ff6b35; color:#fff; font-size:0.58rem; font-weight:900;
            padding:1px 5px; border-radius:999px; white-space:nowrap;
            border:1.5px solid var(--surface); line-height:1.6;">
            🔥${myStreak}d
          </span>` : ''}
      </div>
      <span style="font-size:0.68rem; font-weight:700; color:var(--muted);">
        ${iPosted ? 'Você' : 'Postar'}
      </span>
    </button>
    ${stories
      .filter(u => u.id !== currentUser.id)
      .map(u => {
        const post = posts.find(p => p.userId === u.id && p.dayKey === today);
        return `
          <button type="button" data-br-story="${u.id}" style="
            display:flex; flex-direction:column; align-items:center; gap:5px;
            background:none; border:none; cursor:pointer; flex-shrink:0;">
            <div style="
              width:52px; height:52px; border-radius:50%;
              border:2.5px solid var(--blue);
              overflow:hidden; box-shadow:0 2px 8px rgba(0,0,0,0.15);">
              ${post?.photo
                ? `<img src="${escapeHtml(post.photo)}" style="width:100%;height:100%;object-fit:cover;" alt="" />`
                : `<div style="width:100%;height:100%;background:var(--ink);display:grid;place-items:center;
                             font-family:var(--font-body);font-weight:800;font-size:0.9rem;color:#fff;">
                     ${escapeHtml(initials(u.name))}
                   </div>`
              }
            </div>
            <span style="font-size:0.68rem; font-weight:700; color:var(--muted); max-width:52px;
                         overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
              ${escapeHtml(u.name.split(' ')[0])}
            </span>
          </button>
        `;
      }).join('')}
  `;

  document.getElementById('brMyStory')?.addEventListener('click', () => {
    if (!brCurrentUserPostedToday()) {
      document.getElementById('brPostModal').style.display = 'grid';
    } else {
      // Vai para o post do dia do próprio usuário
      const myPost = getBRPosts().find(p => p.userId === currentUser.id && p.dayKey === brTodayKey());
      if (myPost?.photo) openBRLightbox(myPost.photo);
    }
  });

  el.querySelectorAll('[data-br-story]').forEach(btn => {
    btn.addEventListener('click', () => {
      const uid = btn.dataset.brStory;
      const post = getBRPosts().find(p => p.userId === uid && p.dayKey === brTodayKey());
      if (post?.photo) openBRLightbox(post.photo);
    });
  });
}

function renderBRFeed() {
  if (currentUser.role === 'responsavel') return;
  const el = document.getElementById('brFeed');
  if (!el) return;

  const posts = getBRPosts(); // already sorted newest first

  if (!posts.length) {
    el.innerHTML = `
      <div style="text-align:center; padding:40px 20px; color:var(--muted);">
        <p style="font-size:2rem; margin:0 0 8px;">📸</p>
        <p style="font-weight:700;">Nenhuma postagem ainda.</p>
        <p style="font-size:0.88rem;">Seja o primeiro a compartilhar seu momento com Deus hoje!</p>
      </div>`;
    return;
  }

  // Group posts by dayKey, sorted newest first
  const grouped = [];
  const seen = new Map();
  for (const post of posts) {
    if (!seen.has(post.dayKey)) {
      seen.set(post.dayKey, []);
      grouped.push({ dayKey: post.dayKey, posts: seen.get(post.dayKey) });
    }
    seen.get(post.dayKey).push(post);
  }

  function dayLabel(dayKey) {
    const today = brTodayKey();
    if (dayKey === today) return '📅 Hoje';
    // compute yesterday
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yesterday = `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`;
    if (dayKey === yesterday) return '⏪ Ontem';
    // parse dayKey
    const parts = dayKey.split('-');
    const dt = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
    return dt.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  el.innerHTML = grouped.map(group => `
    <div class="br-day-group" style="animation:fadeSlideIn 400ms ease forwards;">
      <!-- Day header -->
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;margin-top:4px;">
        <div style="height:1px;flex:1;background:var(--line);"></div>
        <span style="font-size:0.78rem;font-weight:800;letter-spacing:0.04em;color:var(--muted);white-space:nowrap;padding:4px 10px;background:var(--soft);border-radius:99px;border:1px solid var(--line);">${dayLabel(group.dayKey)}</span>
        <div style="height:1px;flex:1;background:var(--line);"></div>
      </div>
      <!-- Posts of this day -->
      <div style="display:grid;gap:14px;">
        ${group.posts.map(post => `
          <article style="border:1px solid var(--line);border-radius:16px;background:var(--surface);overflow:hidden;box-shadow:0 2px 12px rgba(13,17,23,0.05);transition:transform 200ms,box-shadow 200ms;" onmouseenter="this.style.transform='translateY(-2px)';this.style.boxShadow='0 8px 24px rgba(0,0,0,0.1)'" onmouseleave="this.style.transform='';this.style.boxShadow='0 2px 12px rgba(13,17,23,0.05)'">
            <!-- Header do post -->
            <div style="display:flex;align-items:center;gap:10px;padding:12px 14px 10px;">
              <div style="width:40px;height:40px;border-radius:50%;flex-shrink:0;background:var(--ink);color:#fff;display:grid;place-items:center;font-family:var(--font-body);font-weight:900;font-size:0.82rem;overflow:hidden;border:2px solid var(--line);">
                ${post.userPhoto ? `<img src="${escapeHtml(post.userPhoto)}" style="width:100%;height:100%;object-fit:cover;" alt="" />` : escapeHtml(initials(post.userName))}
              </div>
              <div style="flex:1;min-width:0;">
                <strong style="font-size:0.90rem;display:block;line-height:1.2;">${escapeHtml(post.userName)}</strong>
                <span style="font-size:0.74rem;color:var(--muted);">${brRelativeTime(post.createdAt)}</span>
              </div>
              ${canManage() ? `<button type="button" data-br-delete="${post.id}" style="background:none;border:1px solid var(--line);cursor:pointer;color:var(--muted);font-size:0.76rem;padding:3px 8px;border-radius:6px;transition:all 150ms;" onmouseenter="this.style.background='#fef2f2';this.style.color='#dc2626'" onmouseleave="this.style.background='none';this.style.color='var(--muted)'">Remover</button>` : ''}
            </div>
            <!-- Foto -->
            ${post.photo ? `<div style="background:#000;cursor:zoom-in;overflow:hidden;" data-br-lightbox="${escapeHtml(post.photo)}"><img src="${escapeHtml(post.photo)}" alt="Post de ${escapeHtml(post.userName)}" style="width:100%;max-height:420px;object-fit:cover;display:block;transition:transform 300ms;" onmouseenter="this.style.transform='scale(1.02)'" onmouseleave="this.style.transform=''" /></div>` : ''}
            <!-- Caption + versículo -->
            <div style="padding:12px 14px 14px;display:grid;gap:6px;">
              ${post.caption ? `<p style="margin:0;font-size:0.92rem;line-height:1.55;color:var(--ink);"><strong>${escapeHtml(post.userName.split(' ')[0])}</strong> ${escapeHtml(post.caption)}</p>` : ''}
              ${post.verse ? `<p style="margin:0;font-size:0.80rem;color:var(--blue);font-weight:700;padding:6px 10px;background:rgba(47,115,248,0.07);border-radius:6px;border-left:3px solid var(--blue);">📖 ${escapeHtml(post.verse)}</p>` : ''}
              <!-- Curtidas -->
              <div style="display:flex;align-items:center;gap:8px;margin-top:4px;">
                <button type="button" data-br-like="${post.id}" style="background:none;border:none;cursor:pointer;padding:4px 8px;font-size:1.1rem;line-height:1;display:flex;align-items:center;gap:4px;border-radius:8px;transition:background 150ms;" onmouseenter="this.style.background='var(--soft)'" onmouseleave="this.style.background='none'">
                  ${(post.likes || []).includes(currentUser.id) ? '🔥' : '🤍'}
                  <span style="font-size:0.80rem;font-weight:700;color:var(--muted);">${(post.likes || []).length || ''}</span>
                </button>
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    </div>
  `).join('');

  // Lightbox
  el.querySelectorAll('[data-br-lightbox]').forEach(el => {
    el.addEventListener('click', () => openBRLightbox(el.dataset.brLightbox));
  });

  // Curtir
  el.querySelectorAll('[data-br-like]').forEach(btn => {
    btn.addEventListener('click', () => brToggleLike(btn.dataset.brLike));
  });

  // Remover (líderes)
  el.querySelectorAll('[data-br-delete]').forEach(btn => {
    btn.addEventListener('click', () => {
      showConfirm('Remover este post do BibleRats?', () => {
        dbApi?.remove(BR_COLLECTION, btn.dataset.brDelete);
        renderBRFeed();
        renderBRStories();
      });
    });
  });
}

function brToggleLike(postId) {
  if (currentUser.role === 'responsavel') return;
  const posts = getBRPosts();
  const post  = posts.find(p => p.id === postId);
  if (!post) return;

  const likes = post.likes || [];
  if (likes.includes(currentUser.id)) {
    post.likes = likes.filter(id => id !== currentUser.id);
  } else {
    post.likes = [...likes, currentUser.id];
  }
  dbApi?.save(BR_COLLECTION, post);
  renderBRFeed();
}

function openBRLightbox(src) {
  if (currentUser.role === 'responsavel') return;
  const lb = document.getElementById('brLightbox');
  document.getElementById('brLightboxImg').src = src;
  lb.style.display = 'grid';
}

function bindBREvents() {
  if (currentUser.role === 'responsavel') return;
  // Abrir modal
  document.getElementById('brOpenPostBtn')?.addEventListener('click', () => {
    if (brCurrentUserPostedToday()) {
      document.getElementById('brPostMsg').textContent = 'Você já postou hoje! Volte amanhã. 🔥';
      return;
    }
    document.getElementById('brPostModal').style.display = 'grid';
  });

  // Fechar modal
  document.getElementById('brCloseModal')?.addEventListener('click', () => {
    document.getElementById('brPostModal').style.display = 'none';
  });

  // Preview da foto
  document.getElementById('brPhotoInput')?.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;

    // Comprime para max 800px antes de salvar em base64
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX = 800;
        const ratio = Math.min(MAX / img.width, MAX / img.height, 1);
        canvas.width  = img.width  * ratio;
        canvas.height = img.height * ratio;
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        brPhotoBase64 = canvas.toDataURL('image/jpeg', 0.75);

        const preview = document.getElementById('brPhotoPreview');
        const label   = document.getElementById('brPhotoLabel');
        preview.src   = brPhotoBase64;
        preview.style.display = 'block';
        label.querySelector('span').style.display  = 'none';
        label.querySelector('span:last-of-type')?.style && (label.querySelector('span').style.display = 'none');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  // Submeter post
  document.getElementById('brSubmitPost')?.addEventListener('click', () => {
    const caption = document.getElementById('brCaption').value.trim();
    const verse   = document.getElementById('brVerse').value.trim();
    const msg     = document.getElementById('brPostMsg');

    if (!brPhotoBase64 && !caption) {
      msg.style.color = '#b91c1c';
      msg.textContent = 'Adicione uma foto ou escreva algo.';
      return;
    }

    const profile = getProfileFromStorage();

    dbApi?.save(BR_COLLECTION, {
      id:        `br_${Date.now()}`,
      userId:    currentUser.id,
      userName:  currentUser.name,
      userPhoto: profile.photo || '',
      photo:     brPhotoBase64,
      caption,
      verse,
      dayKey:    brTodayKey(),
      likes:     [],
      createdAt: Date.now(),
    });

    // Reset
    brPhotoBase64 = '';
    document.getElementById('brCaption').value = '';
    document.getElementById('brVerse').value   = '';
    document.getElementById('brPhotoPreview').style.display = 'none';
    document.getElementById('brPostModal').style.display = 'none';
    document.getElementById('brPhotoInput').value = '';

    renderBRFeed();
    renderBRStories();
  });

  // Fechar lightbox ao clicar fora
  document.getElementById('brLightbox')?.addEventListener('click', function(e) {
    if (e.target === this) this.style.display = 'none';
  });
}

function renderBRStreakBoard() {
  if (currentUser.role === 'responsavel') return;
  const el = document.getElementById('brStreakBoard');
  if (!el) return;

  const users = getUsers();
  const posts = getBRPosts();
  const now = new Date();

  // Build streaks
  const userStreaks = users
    .map(u => ({ ...u, streak: getBRStreak(u.id) }))
    .filter(u => u.streak > 0)
    .sort((a, b) => b.streak - a.streak)
    .slice(0, 5);

  // Weekly check-in counts
  const weekAgo = Date.now() - 7 * 86400000;
  const monthAgo = Date.now() - 30 * 86400000;

  function countFor(userId, since) {
    const days = new Set(posts.filter(p => p.userId === userId && p.createdAt > since).map(p => p.dayKey));
    return days.size;
  }

  // Who leads this week
  const weekLeader = users
    .map(u => ({ ...u, count: countFor(u.id, weekAgo) }))
    .sort((a, b) => b.count - a.count)[0];

  const monthLeader = users
    .map(u => ({ ...u, count: countFor(u.id, monthAgo) }))
    .sort((a, b) => b.count - a.count)[0];

  const myStreak = getBRStreak(currentUser.id);
  const myWeek = countFor(currentUser.id, weekAgo);
  const myMonth = countFor(currentUser.id, monthAgo);

  el.innerHTML = `
    <!-- My stats -->
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px;">
      <div style="background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:12px;text-align:center;">
        <p style="margin:0;font-size:1.7rem;font-weight:800;font-family:var(--font-body);font-variant-numeric:tabular-nums;color:var(--blue);">${myStreak}</p>
        <p style="margin:2px 0 0;font-size:0.70rem;font-weight:700;color:var(--muted);">🔥 Sequência</p>
      </div>
      <div style="background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:12px;text-align:center;">
        <p style="margin:0;font-size:1.7rem;font-weight:800;font-family:var(--font-body);font-variant-numeric:tabular-nums;color:#8b5cf6;">${myWeek}</p>
        <p style="margin:2px 0 0;font-size:0.70rem;font-weight:700;color:var(--muted);">📅 Esta semana</p>
      </div>
      <div style="background:var(--soft);border:1px solid var(--line);border-radius:12px;padding:12px;text-align:center;">
        <p style="margin:0;font-size:1.7rem;font-weight:800;font-family:var(--font-body);font-variant-numeric:tabular-nums;color:#10b981;">${myMonth}</p>
        <p style="margin:2px 0 0;font-size:0.70rem;font-weight:700;color:var(--muted);">🗓️ Este mês</p>
      </div>
    </div>

    <!-- Leaders -->
    ${weekLeader?.count > 0 || monthLeader?.count > 0 ? `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
        ${weekLeader?.count > 0 ? `
          <div style="background:linear-gradient(135deg,rgba(47,115,248,0.12),transparent);border:1px solid rgba(47,115,248,0.25);border-radius:12px;padding:11px 12px;">
            <p style="margin:0;font-size:0.68rem;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:var(--blue);">⭐ Líder da semana</p>
            <p style="margin:3px 0 0;font-size:0.86rem;font-weight:800;color:var(--ink);">${escapeHtml(weekLeader.name.split(' ')[0])}</p>
            <p style="margin:1px 0 0;font-size:0.72rem;color:var(--muted);font-weight:600;">${weekLeader.count} check-ins</p>
          </div>` : ''}
        ${monthLeader?.count > 0 ? `
          <div style="background:linear-gradient(135deg,rgba(16,185,129,0.12),transparent);border:1px solid rgba(16,185,129,0.25);border-radius:12px;padding:11px 12px;">
            <p style="margin:0;font-size:0.68rem;font-weight:800;letter-spacing:0.04em;text-transform:uppercase;color:#10b981;">🏆 Líder do mês</p>
            <p style="margin:3px 0 0;font-size:0.86rem;font-weight:800;color:var(--ink);">${escapeHtml(monthLeader.name.split(' ')[0])}</p>
            <p style="margin:1px 0 0;font-size:0.72rem;color:var(--muted);font-weight:600;">${monthLeader.count} check-ins</p>
          </div>` : ''}
      </div>` : ''}

    <!-- Top Streaks -->
    ${userStreaks.length > 0 ? `
      <p style="margin:0 0 8px;font-size:0.72rem;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:var(--muted);">Top sequências</p>
      <div style="display:grid;gap:6px;">
        ${userStreaks.map((u, i) => `
          <div style="display:flex;align-items:center;gap:10px;padding:9px 12px;background:var(--soft);border-radius:10px;border:1px solid var(--line);">
            <span style="font-size:0.82rem;font-weight:900;color:var(--muted);width:16px;text-align:center;">${i===0?'🥇':i===1?'🥈':i===2?'🥉':i+1}</span>
            <span style="flex:1;font-size:0.86rem;font-weight:700;color:var(--ink);">${escapeHtml(u.name.split(' ')[0])}</span>
            <span style="font-size:0.82rem;font-weight:900;color:#ff6b35;">🔥 ${u.streak}d</span>
          </div>
        `).join('')}
      </div>` : ''}
  `;
}

function renderBibleRats() {
  if (currentUser.role === 'responsavel') return;
  renderBRStreakBoard();
  renderBRStories();
  renderBRFeed();
}

