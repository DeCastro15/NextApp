// Next · controle semanal das células
// Arquivo carregado por next.html; a ordem dos <script> importa.

// ── Controle semanal de células ─────────────────────────────────────────────

// Retorna a chave ISO da semana (ex: "2026-W22") para uma Date.
// Semana começa na segunda-feira (ISO 8601).
function getIsoWeekKey(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7; // dom=7
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

// Retorna a chave ISO da semana que contém "date" mais N semanas.
function shiftWeekKey(weekKey, n) {
  const [yr, wk] = weekKey.split('-W').map(Number);
  // Recalcula a partir da segunda-feira da semana dada
  const jan4 = new Date(Date.UTC(yr, 0, 4));
  const startOfWeek1 = new Date(jan4);
  startOfWeek1.setUTCDate(jan4.getUTCDate() - (jan4.getUTCDay() || 7) + 1);
  const targetMonday = new Date(startOfWeek1);
  targetMonday.setUTCDate(startOfWeek1.getUTCDate() + (wk - 1 + n) * 7);
  return getIsoWeekKey(targetMonday);
}

// Chave de armazenamento das confirmações por célula
const CELL_CONFIRM_KEY = 'next_cell_week_confirmed';

// Fica no Supabase (next_settings) para todos os jovens verem a mesma semana liberada.
function getCellConfirmations() {
  const data = getValue(CELL_CONFIRM_KEY, {});
  return data && typeof data === 'object' ? data : {};
}

function setCellConfirmation(cellId, weekKey) {
  setValue(CELL_CONFIRM_KEY, { ...getCellConfirmations(), [cellId]: weekKey });
}

// Retorna a Date da próxima ocorrência de weekdayNum a partir de fromDate (inclusive).
function nextOccurrenceFrom(weekdayNum, fromDate) {
  const d = new Date(fromDate);
  d.setHours(0, 0, 0, 0);
  let tries = 0;
  while (d.getDay() !== weekdayNum && tries < 8) {
    d.setDate(d.getDate() + 1);
    tries++;
  }
  return tries < 8 ? d : null;
}

// Retorna a Date da ocorrência de célula visível para a semana atual.
// Retorna null se bloqueada (semana anterior não confirmada).
function getUnlockedCellDate(cellId, weekdayNum) {
  const confirmations = getCellConfirmations();
  const confirmedWeek = confirmations[cellId]; // semana já confirmada pelo líder
  const today = new Date();
  const thisWeekKey = getIsoWeekKey(today);

  // Primeira vez: não há confirmação anterior — mostra a ocorrência desta semana
  // para que o líder possa confirmar.
  if (!confirmedWeek) {
    // Encontra a segunda-feira desta semana ISO
    const monday = new Date(today);
    const dow = monday.getDay() || 7;
    monday.setDate(monday.getDate() - dow + 1);
    monday.setHours(0, 0, 0, 0);
    return nextOccurrenceFrom(weekdayNum, monday);
  }

  // A semana cujo evento pode ser exibido = confirmedWeek + 1
  const allowedWeek = shiftWeekKey(confirmedWeek, 1);

  // Só exibe se a semana permitida é a atual ou anterior (nunca adiantada)
  if (allowedWeek > thisWeekKey) return null; // bloqueada: líder não confirmou ainda

  // Encontra a ocorrência na semana permitida
  const [yr, wk] = allowedWeek.split('-W').map(Number);
  const jan4 = new Date(Date.UTC(yr, 0, 4));
  const startOfWeek1 = new Date(jan4);
  startOfWeek1.setUTCDate(jan4.getUTCDate() - (jan4.getUTCDay() || 7) + 1);
  const allowedMonday = new Date(startOfWeek1);
  allowedMonday.setUTCDate(startOfWeek1.getUTCDate() + (wk - 1) * 7);
  allowedMonday.setHours(0, 0, 0, 0);

  return nextOccurrenceFrom(weekdayNum, allowedMonday);
}

// Salva um único evento de célula para userId na data indicada.
function saveCellEventForUser(cell, date, userId, userName, role) {
  const eventId = `cell_${cell.id}_${userId}_${date.getTime()}`;
  const weekKey = getIsoWeekKey(date);
  dbApi?.save('next_events', {
    id: eventId,
    date: String(date.getDate()),
    month: date.toLocaleDateString('pt-BR', { month: 'long' }),
    weekDay: date.toLocaleDateString('pt-BR', { weekday: 'long' }),
    time: cell.time,
    title: `Célula — ${cell.name}`,
    text: `Encontro de célula em ${cell.location}.`,
    detail: `Célula ${cell.name} com ${cell.leaders.join(', ')} em ${cell.location}.`,
    location: cell.location,
    audience: role === 'responsavel' ? 'responsaveis' : 'jovens',
    isCellEvent: true,
    cellId: cell.id,
    cellName: cell.name,
    participantId: userId,
    cellWeekKey: weekKey,
    status: 'pending_leader',
  });
}

// Confirmação da célula da semana pelo líder:
// grava a semana como confirmada e cria o evento da PRÓXIMA semana para todos os participantes.
function confirmCellWeek(cellId) {
  const cells = window.NEXT_CELLS || [];
  const cell = cells.find(c => c.id === cellId);
  if (!cell) return;

  const confirmations = getCellConfirmations();
  const confirmedWeek = confirmations[cellId];
  const today = new Date();
  const thisWeekKey = getIsoWeekKey(today);

  // A semana a confirmar é a atual (ou a desbloqueada se ainda não confirmada)
  const weekToConfirm = confirmedWeek ? shiftWeekKey(confirmedWeek, 1) : thisWeekKey;
  setCellConfirmation(cellId, weekToConfirm);

  // Calcula a data da ocorrência da PRÓXIMA semana
  const nextWeekKey = shiftWeekKey(weekToConfirm, 1);
  const [yr, wk] = nextWeekKey.split('-W').map(Number);
  const jan4 = new Date(Date.UTC(yr, 0, 4));
  const startOfWeek1 = new Date(jan4);
  startOfWeek1.setUTCDate(jan4.getUTCDate() - (jan4.getUTCDay() || 7) + 1);
  const nextMonday = new Date(startOfWeek1);
  nextMonday.setUTCDate(startOfWeek1.getUTCDate() + (wk - 1) * 7);
  nextMonday.setHours(0, 0, 0, 0);
  const nextDate = nextOccurrenceFrom(cell.weekdayNum, nextMonday);
  if (!nextDate) return;

  // Cria o evento para cada participante da célula
  const allEvents = dbApi?.getAll('next_events') || [];
  const participantIds = [...new Set(
    allEvents
      .filter(e => e.isCellEvent && e.cellId === cellId)
      .map(e => e.participantId)
      .filter(Boolean)
  )];

  const allUsers = authApi?.getMockUsers?.() || [];
  participantIds.forEach(pid => {
    const u = allUsers.find(u => u.id === pid);
    saveCellEventForUser(cell, nextDate, pid, u?.name || '', u?.role || 'jovem');
  });

  renderCalendar();
  renderCellWeekPanel();
}

// Adiciona eventos recorrentes de célula para um usuário (chamado do detalhe da agenda)
function addCellEventsForUser(cellId, userId) {
  const cells = window.NEXT_CELLS || [];
  const cell = cells.find(c => c.id === cellId);
  if (!cell) return;

  // Encontra a ocorrência desbloqueada desta semana
  const unlockedDate = getUnlockedCellDate(cellId, cell.weekdayNum);
  if (unlockedDate) {
    saveCellEventForUser(cell, unlockedDate, userId, currentUser.name, 'jovem');

    // Também cria para o responsável, se houver
    const allUsers = authApi?.getMockUsers?.() || [];
    const child=personNext(userId),responsible=allUsers.find(u=>u.role==='responsavel'&&child?.guardianState==='confirmed'&&child.guardianId===u.id);
    if (responsible) {
      const evId = `cell_resp_${cellId}_${responsible.id}_${unlockedDate.getTime()}`;
      dbApi?.save('next_events', {
        id: evId,
        date: String(unlockedDate.getDate()),
        month: unlockedDate.toLocaleDateString('pt-BR', { month: 'long' }),
        weekDay: unlockedDate.toLocaleDateString('pt-BR', { weekday: 'long' }),
        time: cell.time,
        title: `Célula de ${currentUser.name} — ${cell.name}`,
        text: `Encontro de célula do(a) jovem ${currentUser.name} em ${cell.location}.`,
        detail: `${currentUser.name} vai participar da ${cell.name} em ${cell.location}.`,
        location: cell.location,
        audience: 'responsaveis',
        isCellEvent: true,
        cellId: cell.id,
        cellName: cell.name,
        participantId: responsible.id,
        cellWeekKey: getIsoWeekKey(unlockedDate),
        status: 'pending_leader',
      });
    }
  }

  // Registra interesse para liderança
  dbApi?.save('next_cell_interests', {
    id: `ci_${Date.now()}`,
    userId,
    userName: currentUser.name,
    userCity: currentUser.city || '',
    cellId: cell.id,
    cellName: cell.name,
    status: 'pending',
    createdAt: Date.now(),
  });

  authApi?.updateSession({ pendingCellId: cell.id, pendingCellName: cell.name });
  renderCalendar();

  const msg = unlockedDate
    ? `Você foi adicionado à ${cell.name}! O encontro desta semana aparece na sua agenda. 🙌`
    : `Você foi adicionado à ${cell.name}! O encontro aparecerá na agenda assim que a liderança confirmar a célula da semana. 🙌`;
  toast(msg, 'success', 4000);
}

function selectAgendaItem(index) {
  const item = _lastFilteredEvents[index];
  if (!item) return;

  document.querySelectorAll(".agenda-card").forEach((card) => {
    card.classList.toggle("active", Number(card.dataset.agendaIndex) === index);
  });
  document.querySelectorAll(".day-chip").forEach((chip) => {
    chip.classList.toggle("active", chip.dataset.day === String(item.date));
  });
  renderAgendaDetail(index);
}

