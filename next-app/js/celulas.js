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

// ── Encontros de célula na Agenda ──
// Não são gravados: cada aparelho monta os da própria pessoa a partir da célula dela (ou do pedido
// em andamento) e das semanas confirmadas pela liderança. Assim ninguém recebe os encontros dos outros.
function cellOfPerson(person) {
  if (person?.cellId) return { cellId: person.cellId, pending: false };
  const request = getAll('next_cell_interests', [])
    .filter(i => i.userId === person?.id && i.status !== 'cancelled')
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0];
  return request ? { cellId: request.cellId, pending: request.status !== 'confirmed' } : null;
}

function cellEventFor(person, child = false) {
  const membership = cellOfPerson(person);
  const cell = membership && (window.NEXT_CELLS || []).find(c => c.id === membership.cellId);
  const date = cell && getUnlockedCellDate(cell.id, cell.weekdayNum);
  if (!date) return null;
  return {
    id: `cell_${cell.id}_${person.id}_${date.getTime()}`,
    date: String(date.getDate()),
    month: date.toLocaleDateString('pt-BR', { month: 'long' }),
    year: date.getFullYear(),
    weekDay: date.toLocaleDateString('pt-BR', { weekday: 'long' }),
    time: cell.time,
    title: child ? `Célula de ${person.name} — ${cell.name}` : `Célula — ${cell.name}`,
    text: `Encontro de célula em ${cell.location}.`,
    detail: `Célula ${cell.name} com ${cell.leaders.join(', ')} em ${cell.location}.`,
    location: cell.location,
    audience: currentUser.role === 'responsavel' ? 'responsaveis' : 'jovens',
    isCellEvent: true,
    cellId: cell.id,
    pendingCell: membership.pending,
    childName: child ? person.name : '',
  };
}

// Os da própria pessoa e, para o responsável confirmado, os dos filhos vinculados.
function myCellEvents() {
  const users = getUsers();
  const me = users.find(u => u.id === currentUser.id) || currentUser;
  const children = currentUser.role === 'responsavel'
    ? users.filter(u => u.guardianId === currentUser.id && u.guardianState === 'confirmed') : [];
  return [cellEventFor(me), ...children.map(u => cellEventFor(u, true))].filter(Boolean);
}

// Confirmação da célula da semana pelo líder: libera o encontro da semana seguinte na Agenda.
function confirmCellWeek(cellId) {
  if (!(window.NEXT_CELLS || []).some(c => c.id === cellId)) return;
  const confirmedWeek = getCellConfirmations()[cellId];
  // A semana a confirmar é a atual (ou a desbloqueada se ainda não confirmada)
  setCellConfirmation(cellId, confirmedWeek ? shiftWeekKey(confirmedWeek, 1) : getIsoWeekKey(new Date()));
  renderCalendar();
  renderCellWeekPanel();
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

