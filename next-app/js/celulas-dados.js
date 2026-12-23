// Next · lista de células (compartilhada pelas telas)
// Fonte única: carregada por index.html (antes de login.js) e por next.html.
// weekdayNum: 0 = domingo, 1 = segunda, 2 = terça ... 6 = sábado.
window.NEXT_CELLS = [
  {
    id: 'cell_serra_boulevard',
    name: 'Célula Matheus e Julya',
    city: 'Serra',
    leaders: ['Matheus', 'Julya'],
    day: 'Todas as terças',
    weekdayNum: 2,
    time: '20h00',
    location: 'Boulevard Lagoa, Setor Verde',
    phones: ['(27) 99275-6492'],
  },
  {
    id: 'cell_serra_boulevard_amarelo',
    name: 'Célula Dan e Ana Ruth',
    city: 'Serra',
    leaders: ['Dan', 'Ana Ruth'],
    day: 'Todas as terças',
    weekdayNum: 2,
    time: '20h00',
    location: 'Boulevard Lagoa, Setor Amarelo',
    phones: ['(27) 99298-3705'],
  },
  {
    id: 'cell_vitoria_jardim_camburi',
    name: 'Célula Arthur e Nayuri',
    city: 'Vitória',
    leaders: ['Arthur', 'Nayuri'],
    day: 'Todas as terças',
    weekdayNum: 2,
    time: '19h30',
    location: 'Rua Júlia Lacourt Penna, 70, apto 105 - Jardim Camburi',
    phones: ['(27) 98143-9707', '(27) 99886-4744'],
  },
  {
    id: 'cell_vitoria_mata_da_praia',
    name: 'Célula Gabriel e Wendy',
    city: 'Vitória',
    leaders: ['Gabriel', 'Wendy'],
    day: 'Todas as segundas',
    weekdayNum: 1,
    time: '19h30',
    location: 'Av. Rosendo Serapião de Souza Filho, 213, Ed. Aurora, apto 302 - Mata da Praia',
    phones: ['(27) 99893-5602'],
  },
  {
    id: 'cell_serra_valparaiso',
    name: 'Célula Bia e Daniel',
    city: 'Serra',
    leaders: ['Bia', 'Daniel'],
    day: 'Todas as terças',
    weekdayNum: 2,
    time: '19h30',
    location: 'Rua Santa Cruz, 04 - Valparaíso',
    phones: ['(27) 99275-0760'],
  },
  {
    id: 'cell_serra_bicanga',
    name: 'Célula Danilo e Yasmin',
    city: 'Serra',
    leaders: ['Danilo', 'Yasmin'],
    day: 'Todas as segundas',
    weekdayNum: 1,
    time: '19h30',
    location: 'Av. Meridional, 2100 - Bicanga (CEP 29164-747)',
    phones: ['(27) 99951-4815'],
  },
  {
    id: 'cell_vitoria_sao_cristovao',
    name: 'Célula Matheus Savergnini e Brenda',
    city: 'Vitória',
    leaders: ['Matheus Savergnini', 'Brenda'],
    day: 'Todas as segundas',
    weekdayNum: 1,
    time: '19h30',
    location: 'Rua Limiro Caldeira Horst, 46 - São Cristóvão (CEP 29048-580)',
    phones: ['(27) 99887-6310'],
  },
  {
    id: 'cell_vitoria_barro_vermelho',
    name: 'Célula Maria Vitória e Mateus',
    city: 'Vitória',
    leaders: ['Maria Vitória', 'Mateus'],
    day: 'Todas as segundas',
    weekdayNum: 1,
    time: '19h30',
    location: 'Rua Dr. João Carlos de Souza, Ed. Golden Barro Vermelho - Barro Vermelho',
    phones: ['(27) 99701-3015'],
  },
];

// Líderes e férias vêm do banco (tabela next_cells). Usado no login e no app.
window.NextCells = {
  record: (cell) => NextDB.getOne('next_cells', cell?.id) || {},
  hasSurname: (name) => String(name || '').trim().split(/\s+/).filter((part) => part.length > 1).length >= 2,
  // Contas ligadas à célula, com nome e sobrenome; sem ligação, os nomes da lista acima.
  leaders(cell) {
    const linked = this.record(cell).leaders || [];
    if (!linked.length) return (cell?.leaders || []).map((name) => ({ id: '', name }));
    const users = new Map(NextDB.getAll('next_users').map((u) => [u.id, u.name]));
    return linked.map((l) => ({ id: l.id, name: this.hasSurname(users.get(l.id)) ? users.get(l.id) : l.name }));
  },
  leaderNames(cell) { return this.leaders(cell).map((l) => l.name).join(' e '); },
  vacation(cell) { const v = this.record(cell).vacation; return v?.from && v?.to ? v : null; },
};
