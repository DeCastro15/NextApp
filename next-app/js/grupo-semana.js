// Next · grupo semanal
// Arquivo carregado por next.html; a ordem dos <script> importa.

const WEEK_GROUP_COLLECTION = 'next_week_group_messages';

function renderWeekGroupChat() {
  const accessEl = document.getElementById('weekGroupAccess');
  const messagesEl = document.getElementById('weekGroupMessages');
  if (!messagesEl) return;

  // Info do grupo
  const upcomingScale = getAll('next_scales', []).find(s => {
    if(!s.assignments?.some(a=>a.userId===currentUser.id)||!isServoSchedulable(currentUser.id,s.dept))return false;
    const ev = scaleEvents().find(e => e.id === s.eventId);
    if (!ev) return false;
    const evDate = parseEventDate(ev);
    return evDate && evDate >= Date.now() - 24 * 3600000;
  });

  if (accessEl) {
    if (upcomingScale) {
      const ev = scaleEvents().find(e => e.id === upcomingScale.eventId);
      accessEl.innerHTML = `
        <div style="background:rgba(47,115,248,0.07);border:1px solid var(--blue);border-radius:10px;padding:12px 14px;margin-bottom:14px;">
          <p style="margin:0;font-size:0.86rem;font-weight:700;color:var(--blue);">📅 ${ev ? `${escapeHtml(ev.title)} — Dia ${ev.date}` : 'Próximo culto'}</p>
          <p style="margin:4px 0 0;font-size:0.82rem;color:var(--muted);">Equipe ${escapeHtml(coordName(upcomingScale.dept))} · ${upcomingScale.assignments?.length || 0} servo(s) escalado(s)</p>
        </div>
      `;
    } else {
      accessEl.innerHTML = `<p style="color:var(--muted);font-size:0.85rem;margin:0 0 12px;">Nenhuma escala ativa no momento.</p>`;
    }
  }

  elNext('weekGroupSendBtn').disabled=!upcomingScale;if(!upcomingScale){messagesEl.innerHTML='';return;}
  // Mensagens
  const msgs = getAll(WEEK_GROUP_COLLECTION, []).filter(m=>m.eventId===upcomingScale.eventId).sort((a, b) => a.createdAt - b.createdAt).slice(-50);
  if (!msgs.length) {
    messagesEl.innerHTML = `<p style="color:var(--muted);font-size:0.85rem;text-align:center;padding:20px 0;">Nenhuma mensagem ainda. Seja o primeiro! 👋</p>`;
  } else {
    messagesEl.innerHTML = msgs.map(m => {
      const isMe = m.senderId === currentUser.id;
      return `
        <div style="display:flex;flex-direction:column;align-items:${isMe ? 'flex-end' : 'flex-start'};">
          ${!isMe ? `<span style="font-size:0.72rem;font-weight:700;color:var(--blue);margin-bottom:2px;">${escapeHtml(m.senderName)}</span>` : ''}
          <div style="
            max-width:78%; padding:8px 12px; border-radius:${isMe ? '12px 12px 2px 12px' : '12px 12px 12px 2px'};
            background:${isMe ? 'var(--blue)' : 'var(--line)'}; color:${isMe ? '#fff' : 'var(--ink)'};
            font-size:0.88rem; font-weight:500; line-height:1.45;
          ">${escapeHtml(m.text)}</div>
          <span style="font-size:0.66rem;color:var(--muted);margin-top:2px;">${new Date(m.createdAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</span>
        </div>
      `;
    }).join('');
    setTimeout(() => { messagesEl.scrollTop = messagesEl.scrollHeight; }, 50);
  }

  // Bind send
  const sendBtn = document.getElementById('weekGroupSendBtn');
  const input = document.getElementById('weekGroupInput');
  if(sendBtn){
    const send = () => {
      const text = input?.value.trim();
      if (!text) return;
      const sending = saveItem(WEEK_GROUP_COLLECTION, {
        eventId:upcomingScale.eventId,
        id: `wgm_${Date.now()}`,
        senderId: currentUser.id,
        senderName: currentUser.name,
        text,
        createdAt: Date.now(),
      });
      if (input) input.value = '';
      // A tela é redesenhada: devolve o texto ao campo que estiver aberto.
      sending.then(saved => { if (saved === null) keepTextOnFailure(null, document.getElementById('weekGroupInput'), text); });
      renderWeekGroupChat();
    };
    sendBtn.onclick=send;input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send();}};
  }
}

