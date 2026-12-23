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

// Segunda-feira (horário local) da semana.
function weekMonday(weekKey) {
  const [yr, wk] = weekKey.split('-W').map(Number);
  const jan4 = new Date(yr, 0, 4);
  return new Date(yr, 0, 4 - (jan4.getDay() || 7) + 1 + (wk - 1) * 7);
}

// ── Encontro de cada semana ──
// Aparece sempre como "a confirmar"; o líder da célula confirma, muda ou avisa que não vai ter.
const CELL_STATUS = {
  pending:   { label: 'A confirmar', badge: 'badge-pending' },
  confirmed: { label: 'Confirmada', badge: 'badge-ok' },
  cancelled: { label: 'Não vai ter', badge: 'badge-blocked' },
  vacation:  { label: 'De férias', badge: 'badge-blocked' },
};

function cellMeeting(cell, weekKey) {
  const answer = dbApi.getOne('next_cell_weeks', `${cell.id}_${weekKey}`) || {};
  const day = weekMonday(weekKey);
  day.setDate(day.getDate() + (cell.weekdayNum + 6) % 7);
  const iso = answer.date || isoLocal(day);
  const vacation = NextCells.vacation(cell);
  return {
    weekKey, iso,
    time: answer.time || cell.time,
    location: answer.location || cell.location,
    status: vacation && iso >= vacation.from && iso <= vacation.to ? 'vacation' : answer.status || 'pending',
  };
}

// Próximo encontro a acontecer (pula as férias).
function nextCellMeeting(cell) {
  const today = todayIso();
  const week = getIsoWeekKey(new Date());
  for (let i = -1; i < 60; i++) {
    const m = cellMeeting(cell, shiftWeekKey(week, i));
    if (m.iso >= today && m.status !== 'vacation') return m;
  }
  return null;
}

// ── Encontros de célula na Agenda ──
// Não são gravados: cada aparelho monta os da própria pessoa a partir da célula dela (ou do pedido
// em andamento) e das respostas do líder. Assim ninguém recebe os encontros dos outros.
const CELL_WEEKS_AHEAD = 8;

function cellOfPerson(person) {
  if (person?.cellId) return { cellId: person.cellId, pending: false };
  const request = getAll('next_cell_interests', [])
    .filter(i => i.userId === person?.id && i.status !== 'cancelled')
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0))[0];
  return request ? { cellId: request.cellId, pending: request.status !== 'confirmed' } : null;
}

function cellEventsFor(person, child = false) {
  const membership = cellOfPerson(person);
  const cell = membership && (window.NEXT_CELLS || []).find(c => c.id === membership.cellId);
  if (!cell) return [];
  const thisWeek = getIsoWeekKey(new Date());
  const monday = isoLocal(weekMonday(thisWeek));
  const today = todayIso();
  const meetings = Array.from({ length: CELL_WEEKS_AHEAD + 1 }, (_, i) => cellMeeting(cell, shiftWeekKey(thisWeek, i - 1)))
    .filter(m => m.iso >= today || (m.iso >= monday && m.status === 'confirmed'));
  // As férias aparecem uma vez só, com o período.
  const firstOff = meetings.find(m => m.status === 'vacation');
  return meetings.filter(m => m.status !== 'vacation' || m === firstOff)
    .map(m => cellEvent(cell, m, person, child, membership.pending));
}

function cellEvent(cell, meeting, person, child, pendingCell) {
  const date = new Date(meeting.iso + 'T12:00:00');
  const vacation = NextCells.vacation(cell);
  const who = child ? ` de ${person.name}` : '';
  const off = {
    vacation: [`Célula${who} de férias — ${cell.name}`, vacation && `Sem encontros de ${formatIsoDate(vacation.from)} a ${formatIsoDate(vacation.to)}.`],
    cancelled: [`Sem célula${who} nesta semana — ${cell.name}`, 'O líder avisou que não vai ter encontro.'],
  }[meeting.status];
  const text = off ? off[1] : `${CELL_STATUS[meeting.status].label} · Encontro de célula em ${meeting.location}.`;
  return {
    id: `cell_${cell.id}_${person.id}_${meeting.weekKey}`,
    date: String(date.getDate()),
    month: date.toLocaleDateString('pt-BR', { month: 'long' }),
    year: date.getFullYear(),
    weekDay: date.toLocaleDateString('pt-BR', { weekday: 'long' }),
    time: meeting.time,
    title: off ? off[0] : `Célula${who} — ${cell.name}`,
    text,
    detail: off ? text : `Célula com ${NextCells.leaderNames(cell)} em ${meeting.location}.`,
    location: meeting.location,
    audience: currentUser.role === 'responsavel' ? 'responsaveis' : 'jovens',
    isCellEvent: true,
    cellStatus: meeting.status,
    cellId: cell.id,
    pendingCell,
    childName: child ? person.name : '',
  };
}

// Os da própria pessoa e, para o responsável confirmado, os dos filhos vinculados.
function myCellEvents() {
  const users = getUsers();
  const me = users.find(u => u.id === currentUser.id) || currentUser;
  const children = currentUser.role === 'responsavel'
    ? users.filter(u => u.guardianId === currentUser.id && u.guardianState === 'confirmed') : [];
  return [...cellEventsFor(me), ...children.flatMap(u => cellEventsFor(u, true))];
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

