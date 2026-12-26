// Next · notificações no celular (Web Push)
// Configurações → Notificações: liga/desliga neste aparelho e escolhe os avisos diários.
// O envio é feito pelo servidor (supabase/notificacoes.sql + Edge Function "nx-push").

const PUSH_TOPICS = [
  { key: 'verso', label: 'Versículo do dia, às 7h' },
  { key: 'sabado', label: 'Eventos do dia que estão na Agenda ("Hoje tem...")' },   // chave antiga mantida: preserva quem já ativou
];

const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function urlBase64ToBytes(base64) {
  const padded = (base64 + '='.repeat((4 - base64.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

async function currentPushSubscription() {
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

async function savePushSubscription(sub, topics) {
  const json = sub.toJSON();
  const { error } = await supabaseClient.rpc('nx_push_subscribe', {
    p_endpoint: json.endpoint, p_p256dh: json.keys.p256dh, p_auth: json.keys.auth, p_topics: topics,
  });
  if (error) throw error;
}

async function enablePush(topics) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Permissão negada. Libere as notificações do Next nas configurações do navegador.');
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { data, error } = await supabaseClient.functions.invoke('nx-push', { method: 'GET' });
    if (error || !data?.publicKey) throw new Error('Serviço de notificações indisponível. Tente mais tarde.');
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(data.publicKey) });
  }
  await savePushSubscription(sub, topics);
}

async function disablePush() {
  const sub = await currentPushSubscription();
  if (!sub) return;
  await supabaseClient.rpc('nx_push_unsubscribe', { p_endpoint: sub.endpoint });
  await sub.unsubscribe();
}

async function renderPushPanel() {
  const panel = document.getElementById('pushPanel');
  if (!panel) return;
  const head = `<div><p class="eyebrow">Avisos</p><h3>Notificações</h3>
    <p class="profile-access-text">Receba no celular as escalas, as mensagens da liderança e as respostas aos seus pedidos de oração.</p></div>`;

  if (!supabaseClient || !pushSupported()) {
    const why = !supabaseClient ? 'As notificações funcionam quando o app está ligado ao servidor.'
      : isIos() && !isInstalled() ? 'No iPhone, primeiro adicione o Next à Tela de Início (Compartilhar → Adicionar à Tela de Início) e abra o app por lá.'
      : 'Este navegador não aceita notificações. Tente pelo Chrome, Edge, Firefox ou Safari atualizados.';
    panel.innerHTML = head + `<p class="safety-note">${why}</p>`;
    return;
  }

  const sub = await currentPushSubscription().catch(() => null);
  let topics = null;
  if (sub && Notification.permission === 'granted') {
    const { data } = await supabaseClient.rpc('nx_push_topics', { p_endpoint: sub.endpoint });
    topics = data; // null: o aparelho está inscrito em outra conta ou foi removido
  }
  const on = Array.isArray(topics);
  const blocked = Notification.permission === 'denied';

  panel.innerHTML = head + `
    <label class="push-switch">
      <input type="checkbox" data-push="toggle" ${on ? 'checked' : ''} ${blocked ? 'disabled' : ''} />
      <span>Receber notificações neste aparelho</span>
    </label>
    <fieldset class="push-topics" ${on ? '' : 'disabled'}>
      <legend>Avisos diários</legend>
      ${PUSH_TOPICS.map(t => `<label><input type="checkbox" data-push-topic="${t.key}" ${!on || topics.includes(t.key) ? 'checked' : ''} /> ${escapeHtml(t.label)}</label>`).join('')}
    </fieldset>
    ${blocked ? '<p class="safety-note">As notificações estão bloqueadas neste navegador. Libere nas configurações do site e volte aqui.</p>' : ''}
    <p class="message" data-push-message role="status"></p>`;

  const message = panel.querySelector('[data-push-message]');
  const chosen = () => [...panel.querySelectorAll('[data-push-topic]:checked')].map(i => i.dataset.pushTopic);
  panel.onchange = async (e) => {
    const input = e.target;
    panel.querySelectorAll('input').forEach(i => { i.disabled = true; });
    message.textContent = 'Salvando...';
    try {
      if (input.dataset.push === 'toggle') {
        if (input.checked) { await enablePush(chosen()); toast('Notificações ligadas neste aparelho. 🔔', 'success'); }
        else { await disablePush(); toast('Notificações desligadas neste aparelho.', 'info'); }
      } else if (input.dataset.pushTopic) {
        const current = await currentPushSubscription();
        if (current) await savePushSubscription(current, chosen());
      }
      await renderPushPanel();
    } catch (err) {
      await renderPushPanel();
      const msg = document.querySelector('#pushPanel [data-push-message]');
      if (msg) { msg.textContent = err.message || 'Não foi possível salvar.'; msg.style.color = '#dc2626'; }
    }
  };
}
