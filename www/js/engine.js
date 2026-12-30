'use strict';
/* Regras e cálculos. Não acessa a tela: recebe o estado G e altera o estado G. */
const Engine = (() => {
  const byId = (list, id) => list.find(x => x.id === id);
  const sum = (list, fn) => list.reduce((t, x) => t + fn(x), 0);
  const round = v => Math.round(v * 100) / 100;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const fail = msg => ({ ok: false, msg });
  const done = msg => ({ ok: true, msg });
  let G = null;

  const emptyDay = () => ({ income: 0, expense: 0 });

  function newGame() {
    G = {
      version: DATA.version, integrity: 'ok', money: DATA.startMoney, savings: 0, day: 0, speed: 1, nextId: 1,
      xp: 0, energy: 100, courses: [], shifts: {},
      businesses: [], properties: [], vehicles: [], loans: [], holdings: {}, market: {},
      achievements: {}, log: [], history: [], today: emptyDay(), candidates: {}, events: [],
      negativeDays: 0,
      stats: { shifts: 0, hired: 0, fired: 0, earned: 0, spent: 0, peak: DATA.startMoney, events: 0, promoted: 0, decisions: 0 },
      pending: [], later: [], rivals: [], recent: [], months: []
    };
    DATA.assets.forEach(a => { G.market[a.id] = { price: a.price, hist: [a.price] }; });
    G.history.push(snapshot());
    note('Você começou sua jornada com R$ 100,00.', 'info');
    return G;
  }

  function load(data) {
    const checked = Security.sanitize(data);
    if (!checked.ok) return false;
    G = checked.state;
    return true;
  }

  function note(text, kind, value) {
    G.log.unshift({ day: G.day, text, kind, value: value || 0 });
    if (G.log.length > 250) G.log.length = 250;
  }

  /* Lançamentos que se repetem todo dia viram uma linha por mês no extrato, para ele bater com o saldo. */
  function monthly(label, value) {
    value = round(value);
    if (!value) return;
    const text = label + ' — mês ' + Math.max(1, Math.ceil(G.day / 30));
    const line = G.log.find(l => l.text === text);
    if (line) line.value = round(line.value + value);
    else note(text, value > 0 ? 'gain' : 'loss', value);
  }

  /* Resumo mensal: toda entrada e saída da conta passa por aqui, por isso ele sempre fecha com o saldo. */
  const CATEGORIES = [
    [/^Turno/, 'trabalho'], [/^Receitas/, 'receitas'], [/^Prêmio/, 'premios'], [/^(Aplicação|Resgate|Dividendos)/, 'investimentos'],
    [/poupança/, 'poupanca'], [/^(Empréstimo|Parcela|Pagamento antecipado)/, 'emprestimos'], [/^(Compra|Venda|Melhoria|Reforma|Aquisição)/, 'bens'],
    [/^(Decisão|Campanha)/, 'decisoes'], [/^Salários/, 'salarios'], [/^Despesas/, 'custos'],
    [/^(Contratação|Treinamento|Rescis|Anúncio)/, 'equipe'], [/^Matrícula/, 'cursos'], [/^Juros/, 'juros']
  ];
  let inTick = false;
  function month() {
    /* durante a virada o dia já avançou; fora dela o lançamento pertence ao dia mostrado no topo */
    const day = Math.max(1, inTick ? G.day : G.day + 1), n = Math.ceil(day / 30);
    let m = G.months[G.months.length - 1];
    if (!m || m.n !== n) {
      m = { n, from: day, open: G.money, in: {}, out: {}, opIn: 0, opOut: 0, interest: 0 };
      G.months.push(m);
      if (G.months.length > 24) G.months.shift();
    }
    return m;
  }

  /* Movimentações. "operating" diferencia renda/despesa de compra/venda de patrimônio. */
  function money(value, text, operating, silent) {
    if (!Number.isFinite(value)) throw new Error('valor inválido');
    value = round(value);
    if (!value) return;
    const m = month(), side = value > 0 ? m.in : m.out;
    const category = (CATEGORIES.find(c => c[0].test(text)) || [0, 'outros'])[1];
    side[category] = round((side[category] || 0) + Math.abs(value));
    G.money = round(G.money + value);
    if (operating) {
      if (value > 0) { G.today.income += value; G.stats.earned += value; m.opIn += value; }
      else { G.today.expense -= value; G.stats.spent -= value; m.opOut -= value; }
    }
    if (!silent) note(text, value > 0 ? 'gain' : 'loss', value);
  }
  const canPay = v => Number.isFinite(v) && v >= 0 && G.money >= v;
  const validAmount = v => Number.isFinite(v) && v > 0 && v <= Security.MAX;
  function spend(v, text, operating) {
    if (!canPay(v)) return false;
    money(-v, text, operating);
    return true;
  }

  /* ---------- Trabalho ---------- */
  const level = () => Math.floor(Math.sqrt(G.xp / 40)) + 1;
  const xpFor = lv => 40 * (lv - 1) * (lv - 1);
  function rank(jobId) {
    const n = G.shifts[jobId] || 0;
    let i = 0;
    DATA.ranks.forEach((r, k) => { if (n >= r.shifts) i = k; });
    return { index: i, ...DATA.ranks[i], next: DATA.ranks[i + 1], done: n };
  }
  const jobPay = j => Math.round(j.pay * rank(j.id).mult);
  function jobLock(j) {
    if (level() < j.level) return 'Requer nível ' + j.level;
    if (j.course && !G.courses.includes(j.course)) return 'Requer ' + byId(DATA.courses, j.course).name;
    if (j.needsCar && !G.vehicles.some(v => v.type !== 'moto')) return 'Requer um carro';
    return '';
  }
  function work(id) {
    const j = byId(DATA.jobs, id);
    if (!j) return fail('Emprego inexistente.');
    const lock = jobLock(j);
    if (lock) return fail(lock);
    if (G.energy < j.energy) return fail('Sem energia. Deixe o tempo passar para descansar.');
    const pay = jobPay(j), before = rank(id).index;
    G.energy -= j.energy;
    G.xp += j.xp;
    G.shifts[id] = (G.shifts[id] || 0) + 1;
    G.stats.shifts++;
    money(pay, 'Turno: ' + j.name, true);
    if (rank(id).index > before) {
      note('Promoção! Você agora é ' + rank(id).name + ' em ' + j.name + '.', 'gold');
      return done('Promoção para ' + rank(id).name + '!');
    }
    return done('+ R$ ' + pay + ' por um turno');
  }
  function study(id) {
    const c = byId(DATA.courses, id);
    if (!c || G.courses.includes(id)) return fail('Curso já concluído.');
    if (c.requires && !G.courses.includes(c.requires)) return fail('Faça antes: ' + byId(DATA.courses, c.requires).name + '.');
    if (!spend(c.cost, 'Matrícula: ' + c.name, true)) return fail('Dinheiro insuficiente.');
    G.courses.push(id);
    G.xp += c.xp;
    return done('Curso concluído: ' + c.name);
  }

  /* ---------- Empresas ---------- */
  const bType = b => byId(DATA.businesses, b.type);
  const unitsOf = type => G.businesses.filter(b => b.type === type).length;
  const businessPrice = type => Math.round(byId(DATA.businesses, type).cost * Math.pow(1.18, unitsOf(type)));
  const slots = b => 2 + Math.floor((b.level - 1) / 2);
  const baseRevenue = type => { const t = byId(DATA.businesses, type); return t.cost / t.payback / 0.43; };
  const levelMult = lv => 1 + 0.35 * (lv - 1);
  const listUpgrade = b => Math.round(bType(b).cost * 0.45 * Math.pow(1.45, b.level - 1));
  const upgradeCost = b => Math.round(listUpgrade(b) * (G.courses.includes('engenharia') ? 0.92 : 1));
  const vehicleBonus = () => Math.min(0.12, sum(G.vehicles, v => byId(DATA.vehicles, v.type).bonus));
  const eventMult = (b, on) => G.events.reduce((m, e) => (DATA.effects[e.label].on === on && (!e.target || e.target === b.id) ? m * e.mult : m), 1);

  const trait = s => byId(DATA.traits, s.trait);
  const holder = (b, post) => b.staff.find(s => s.post === post);
  const managed = b => !!holder(b, 'gerente') || b.staff.some(s => s.role === 'gerente');

  /* Quanto cada pessoa soma à empresa. A moral pesa em tudo o que é desempenho. */
  function contribution(b, s) {
    const t = trait(s), m = s.morale / 100;
    return (0.05 * s.skill + 0.012 * s.attrs[bType(b).focus] + 0.015 * s.grade + (t.prod || 0)) * m
      + (s.role === 'vendedor' ? 0.02 : 0);
  }
  function teamBonus(b) {
    let productivity = 0.7, sales = 0, cut = 0, rival = 0;
    b.staff.forEach(s => {
      const t = trait(s);
      productivity += contribution(b, s);
      sales += t.sales || 0;
      cut += (t.cost || 0) + (s.role === 'tecnico' ? 0.03 : 0);
      rival += t.rival || 0;
    });
    const manager = holder(b, 'gerente'), seller = holder(b, 'vendas'), tech = holder(b, 'tecnico');
    if (manager) productivity += (0.04 + 0.02 * manager.attrs.gestao) * (manager.morale / 100);
    if (seller) sales += 0.02 * seller.attrs.vendas * (seller.morale / 100);
    if (tech) cut += 0.02 * tech.attrs.tecnica * (tech.morale / 100);
    if (bType(b).advanced && !manager) productivity -= 0.15;
    if (bType(b).advanced && G.courses.includes('logistica')) sales += 0.03;
    if (G.courses.includes('tecnologia')) cut += 0.02;
    return { productivity, sales, cut: Math.min(0.22, cut), rival: Math.min(0.3, rival) };
  }

  const rivalOf = type => G.rivals.find(r => r.type === type);
  function rivalLoss(b, team) {
    const r = rivalOf(b.type);
    if (!r) return 0;
    const defense = Math.min(0.6, (b.level - 1) * 0.04 + team.rival + (G.courses.includes('governanca') ? 0.3 : 0));
    return Math.min(0.5, r.power * { baixo: 0.35, normal: 1, alto: 1.6 }[b.price] * (1 - defense));
  }
  function priceMult(b) {
    if (b.price === 'baixo') return 0.93;
    if (b.price !== 'alto') return 1;
    const good = b.level >= 3 && b.staff.length && sum(b.staff, s => s.skill) / b.staff.length >= 3;
    return good ? 1.07 : 0.95;
  }

  function report(b) {
    const base = baseRevenue(b.type) * levelMult(b.level);
    const team = teamBonus(b);
    const network = Math.min(0.3, 0.03 * (unitsOf(b.type) - 1));
    const bonus = 1 + network + team.sales + vehicleBonus() + (G.courses.includes('mba') ? 0.05 : 0);
    const lost = rivalLoss(b, team);
    const revenue = base * team.productivity * bonus * priceMult(b) * (1 - lost) * eventMult(b, 'revenue');
    const fixed = base * 0.5 * (1 - team.cut) * eventMult(b, 'cost');
    const wages = sum(b.staff, s => s.wage);
    return { revenue, fixed, wages, profit: revenue - fixed - wages, productivity: team.productivity, network, lost };
  }

  const managerCount = () => G.businesses.filter(b => holder(b, 'gerente')).length;
  /* Empresas avançadas exigem preparação */
  function businessLock(type) {
    const t = byId(DATA.businesses, type);
    if (!t || !t.advanced) return '';
    const missing = t.courses.find(c => !G.courses.includes(c));
    if (missing) return 'Requer ' + byId(DATA.courses, missing).name;
    const [base, lv] = t.after;
    if (!G.businesses.some(b => b.type === base && b.level >= lv)) return 'Requer ' + byId(DATA.businesses, base).name + ' nível ' + lv;
    if (managerCount() < t.managers) return `Requer ${t.managers} gerente(s) nomeado(s)`;
    return '';
  }

  function buyBusiness(type) {
    const t = byId(DATA.businesses, type);
    if (!t) return fail('Negócio inexistente.');
    if (unitsOf(type) >= DATA.maxUnits) return fail('Limite de unidades atingido.');
    if (businessLock(type)) return fail(businessLock(type) + '.');
    const price = businessPrice(type);
    if (!spend(price, 'Compra: ' + t.name)) return fail('Dinheiro insuficiente.');
    const n = unitsOf(type) + 1;
    G.businesses.push({ id: G.nextId++, type, name: t.name + (n > 1 ? ' — Filial ' + n : ''), level: 1, staff: [], invested: price, auto: false, price: 'normal' });
    return done(n > 1 ? 'Nova filial aberta!' : 'Negócio aberto! Contrate funcionários para lucrar mais.');
  }
  const findBusiness = id => G.businesses.find(b => b.id === id);
  function upgradeBusiness(id) {
    const b = findBusiness(id);
    if (!b) return fail('Empresa não encontrada.');
    if (b.level >= DATA.maxLevel) return fail('Nível máximo.');
    const cost = upgradeCost(b);
    if (!spend(cost, 'Melhoria: ' + b.name)) return fail('Dinheiro insuficiente.');
    b.invested += listUpgrade(b); /* valor de tabela: o desconto do curso não muda o valor da empresa */
    b.level++;
    return done(b.name + ' subiu para o nível ' + b.level);
  }
  const businessValue = b => b.invested * 0.7;
  function sellBusiness(id) {
    const b = findBusiness(id);
    if (!b) return fail('Empresa não encontrada.');
    const severance = sum(b.staff, s => s.wage * 10);
    money(businessValue(b), 'Venda: ' + b.name);
    if (severance) money(-severance, 'Rescisões: ' + b.name, true);
    G.businesses = G.businesses.filter(x => x !== b);
    G.events = G.events.filter(e => e.target !== id);
    delete G.candidates[id];
    G.pending = G.pending.filter(p => p.biz !== id);
    G.later = G.later.filter(p => p.biz !== id);
    G.rivals = G.rivals.filter(r => unitsOf(r.type));
    if (!G.businesses.length) G.pending = G.pending.filter(p => DATA.situations[p.key].scope !== 'global');
    G.pending = G.pending.filter(p => p.key !== 'concorrente' || G.rivals.some(r => r.id === p.ref));
    return done('Empresa vendida.');
  }

  /* ---------- Funcionários ---------- */
  function makeCandidate(type) {
    const max = Math.random();
    const skill = max < 0.3 ? 1 : max < 0.55 ? 2 : max < 0.78 ? 3 : max < 0.93 ? 4 : 5;
    const person = pick(DATA.traits), attrs = {};
    DATA.attrs.forEach(a => { attrs[a.id] = 0; });
    /* um ponto forte, e às vezes um segundo */
    attrs[pick(DATA.attrs).id] = 1 + Math.floor(Math.random() * 3);
    if (Math.random() < 0.4) { const k = pick(DATA.attrs).id; attrs[k] = Math.max(attrs[k], 1); }
    const points = sum(Object.values(attrs), v => v);
    return {
      id: G.nextId++, name: pick(DATA.firstNames) + ' ' + pick(DATA.lastNames), role: pick(DATA.roles).id, skill, morale: 100,
      wage: round(Math.max(1, baseRevenue(type) * 0.012 * skill * rnd(0.8, 1.25) * (1 + 0.04 * points) * (person.wage || 1))),
      trait: person.id, attrs, xp: 0, grade: 0, post: ''
    };
  }
  function candidates(id) {
    const b = findBusiness(id);
    if (!b) return [];
    if (!G.candidates[id]) G.candidates[id] = [0, 1, 2].map(() => makeCandidate(b.type));
    return G.candidates[id];
  }
  function refreshCandidates(id) {
    const b = findBusiness(id);
    if (!b) return fail('Empresa não encontrada.');
    const fee = Math.round(Math.max(10, baseRevenue(b.type) * 0.2));
    if (!spend(fee, 'Anúncio de vaga: ' + b.name, true)) return fail('Dinheiro insuficiente para anunciar a vaga.');
    delete G.candidates[id];
    candidates(id);
    return done('Novos candidatos.');
  }
  const hireFee = c => Math.round(c.wage * 3);
  function hire(bizId, candId) {
    const b = findBusiness(bizId), list = candidates(bizId), c = list.find(x => x.id === candId);
    if (!b || !c) return fail('Candidato indisponível.');
    if (b.staff.length >= slots(b)) return fail('Sem vagas. Melhore a empresa para abrir mais.');
    if (!spend(hireFee(c), 'Contratação: ' + c.name, true)) return fail('Dinheiro insuficiente para a admissão.');
    b.staff.push(c);
    list.splice(list.indexOf(c), 1, makeCandidate(b.type));
    G.stats.hired++;
    return done(c.name + ' entrou para a equipe.');
  }
  function withStaff(bizId, staffId, fn) {
    const b = findBusiness(bizId), s = b && b.staff.find(x => x.id === staffId);
    return s ? fn(b, s) : fail('Funcionário não encontrado.');
  }
  const fire = (bizId, staffId) => withStaff(bizId, staffId, (b, s) => {
    if (!spend(round(s.wage * 10), 'Rescisão: ' + s.name, true)) return fail('Dinheiro insuficiente para a rescisão.');
    b.staff.splice(b.staff.indexOf(s), 1);
    if (s.post === 'gerente') b.auto = false;
    G.stats.fired++;
    return done(s.name + ' foi desligado(a).');
  });
  const discount = b => (holder(b, 'pessoas') ? 0.85 : 1);
  const trainCost = (s, b) => Math.round(s.wage * 25 * (b ? discount(b) : 1));
  const train = (bizId, staffId) => withStaff(bizId, staffId, (b, s) => {
    if (s.skill >= 5) return fail('Habilidade máxima.');
    if (!spend(trainCost(s, b), 'Treinamento: ' + s.name, true)) return fail('Dinheiro insuficiente.');
    s.wage = round(s.wage * (s.skill + 1.5) / (s.skill + 0.5) * 0.9);
    s.skill++;
    return done(s.name + ' agora tem habilidade ' + s.skill + '.');
  });
  const raise = (bizId, staffId) => withStaff(bizId, staffId, (b, s) => {
    if (s.morale >= 100) return fail('Moral já está no máximo.');
    s.wage = round(s.wage * 1.1);
    s.morale = 100;
    return done('Aumento de 10% concedido. Moral restaurada.');
  });

  /* Treinos por área: custam mais a cada ponto e aumentam um pouco o salário */
  const coachCost = (b, s, attr) => Math.round(s.wage * (12 + 8 * s.attrs[attr]) * discount(b));
  const coach = (bizId, staffId, attr) => withStaff(bizId, staffId, (b, s) => {
    const a = byId(DATA.attrs, attr);
    if (!a) return fail('Treinamento inexistente.');
    if (s.attrs[attr] >= 5) return fail('Já está no máximo em ' + a.name + '.');
    if (!spend(coachCost(b, s, attr), 'Treinamento de ' + a.name + ': ' + s.name, true)) return fail('Dinheiro insuficiente.');
    s.attrs[attr]++;
    s.wage = round(s.wage * 1.05);
    return done(s.name + ': ' + a.name + ' ' + s.attrs[attr] + '/5.');
  });
  function promotionLock(s) {
    const next = DATA.grades[s.grade + 1];
    if (!next) return 'Nível máximo de carreira';
    if (s.xp < next.days) return 'Faltam ' + Math.ceil(next.days - s.xp) + ' dias de experiência';
    if (s.skill < next.skill) return 'Requer habilidade ' + next.skill;
    if (s.morale < 70) return 'Requer moral de 70%';
    return '';
  }
  const promote = (bizId, staffId) => withStaff(bizId, staffId, (b, s) => {
    const lock = promotionLock(s);
    if (lock) return fail(lock + '.');
    s.grade++;
    s.wage = round(s.wage * 1.12);
    s.morale = 100;
    G.stats.promoted++;
    note(s.name + ' foi promovido(a) a ' + DATA.grades[s.grade].name + '.', 'gold');
    return done(s.name + ' agora é ' + DATA.grades[s.grade].name + '!');
  });
  function postLock(b, s, id) {
    const p = byId(DATA.posts, id);
    if (!p) return 'Cargo inexistente';
    if (s.post === id) return 'Já ocupa este cargo';
    if (holder(b, id)) return 'Cargo ocupado';
    if (s.grade < p.grade) return 'Requer nível ' + DATA.grades[p.grade].name;
    if (s.attrs[p.attr] < p.min) return 'Requer ' + byId(DATA.attrs, p.attr).name + ' ' + p.min;
    return '';
  }
  const appoint = (bizId, staffId, id) => withStaff(bizId, staffId, (b, s) => {
    const lock = postLock(b, s, id);
    if (lock) return fail(lock + '.');
    const p = byId(DATA.posts, id);
    if (s.post) return fail('Retire o cargo atual antes.');
    s.post = id;
    s.wage = round(s.wage * p.raise);
    s.morale = Math.min(100, s.morale + 10);
    note(s.name + ' assumiu o cargo de ' + p.name + ' em ' + b.name + '.', 'gold');
    return done(s.name + ' é ' + p.name + '!');
  });
  const demote = (bizId, staffId) => withStaff(bizId, staffId, (b, s) => {
    const p = byId(DATA.posts, s.post);
    if (!p) return fail('Sem cargo especial.');
    s.wage = round(s.wage / p.raise);
    s.post = '';
    s.morale = Math.max(50, s.morale - 25);
    if (p.id === 'gerente') b.auto = false;
    return done(s.name + ' deixou o cargo de ' + p.name + '.');
  });
  function setAuto(bizId) {
    const b = findBusiness(bizId);
    if (!b || !holder(b, 'gerente')) return fail('É preciso um gerente nomeado.');
    b.auto = !b.auto;
    return done(b.auto ? 'O gerente passa a contratar e decidir.' : 'Gestão automática desligada.');
  }
  /* Um dia de trabalho: experiência, moral e as tarefas do gerente */
  function workday(b) {
    const calm = holder(b, 'pessoas'), manager = holder(b, 'gerente');
    b.staff.forEach(s => {
      const t = trait(s);
      s.xp = round(s.xp + (t.xp || 1));
      if (calm) return;
      if (manager) s.morale = Math.min(100, Math.max(50, s.morale + (s.morale < 90 ? 0.2 : 0)));
      else s.morale = Math.max(50, s.morale - 0.05 * (t.decay === undefined ? 1 : t.decay));
    });
    if (b.auto && manager && G.day % 10 === 0 && b.staff.length < slots(b)) {
      const best = [...candidates(b.id)].sort((x, y) => y.skill - x.skill || x.wage - y.wage)[0];
      if (best && G.money >= hireFee(best) * 5 && report(b).revenue * 0.05 * best.skill > best.wage) hire(b.id, best.id);
    }
  }

  /* ---------- Imóveis ---------- */
  const pType = p => byId(DATA.properties, p.type);
  const propertyPrice = type => {
    const owned = G.properties.filter(p => p.type === type).length;
    return Math.round(byId(DATA.properties, type).cost * (1 + 0.06 * owned));
  };
  function propertyFlow(p) {
    const t = pType(p);
    const rent = p.vacant > 0 ? 0 : p.value * t.rent;
    return { rent, tax: p.value * t.tax, profit: rent - p.value * t.tax };
  }
  function buyProperty(type) {
    const t = byId(DATA.properties, type);
    if (!t) return fail('Imóvel inexistente.');
    const price = propertyPrice(type);
    if (!spend(price, 'Compra: ' + t.name)) return fail('Dinheiro insuficiente.');
    G.properties.push({ id: G.nextId++, type, value: price * 0.97, paid: price, reforms: 0, vacant: 0 });
    return done('Imóvel adquirido!');
  }
  const reformCost = p => Math.round(p.value * 0.12);
  function reformProperty(id) {
    const p = G.properties.find(x => x.id === id);
    if (!p) return fail('Imóvel não encontrado.');
    if (p.reforms >= 3) return fail('Este imóvel já recebeu todas as reformas.');
    const cost = reformCost(p);
    if (!spend(cost, 'Reforma: ' + pType(p).name)) return fail('Dinheiro insuficiente.');
    p.value += cost * 1.03;
    p.reforms++;
    return done('Reforma concluída: imóvel valorizado.');
  }
  function sellProperty(id) {
    const p = G.properties.find(x => x.id === id);
    if (!p) return fail('Imóvel não encontrado.');
    money(p.value * 0.96, 'Venda: ' + pType(p).name);
    G.properties = G.properties.filter(x => x !== p);
    G.pending = G.pending.filter(x => !(DATA.situations[x.key].scope === 'property' && x.ref === id));
    return done('Imóvel vendido (4% de corretagem).');
  }

  /* ---------- Veículos ---------- */
  const vType = v => byId(DATA.vehicles, v.type);
  function buyVehicle(type) {
    const t = byId(DATA.vehicles, type);
    if (!t) return fail('Veículo inexistente.');
    if (!spend(t.cost, 'Compra: ' + t.name)) return fail('Dinheiro insuficiente.');
    G.vehicles.push({ id: G.nextId++, type, value: t.cost * 0.92, paid: t.cost });
    return done(t.name + ' na garagem!');
  }
  function sellVehicle(id) {
    const v = G.vehicles.find(x => x.id === id);
    if (!v) return fail('Veículo não encontrado.');
    money(v.value * 0.95, 'Venda: ' + vType(v).name);
    G.vehicles = G.vehicles.filter(x => x !== v);
    return done('Veículo vendido.');
  }

  /* ---------- Investimentos ---------- */
  const assetValue = id => (G.holdings[id] ? G.holdings[id].qty * G.market[id].price : 0);
  function invest(id, amount) {
    const a = byId(DATA.assets, id);
    amount = round(Number(amount));
    if (!a || !(amount >= 10) || !validAmount(amount)) return fail('O aporte mínimo é R$ 10,00.');
    if (!spend(amount, 'Aplicação: ' + a.name)) return fail('Dinheiro insuficiente.');
    const fee = a.kind === 'fixa' || G.courses.includes('financas') ? 0 : amount * 0.005;
    const h = G.holdings[id] || (G.holdings[id] = { qty: 0, cost: 0 });
    h.qty += (amount - fee) / G.market[id].price;
    h.cost += amount;
    return done('Aplicação realizada.');
  }
  function redeem(id, fraction) {
    const a = byId(DATA.assets, id), h = G.holdings[id];
    if (!a || !h || !(fraction > 0 && fraction <= 1)) return fail('Você não possui este ativo.');
    const gross = h.qty * fraction * G.market[id].price;
    const cost = h.cost * fraction;
    money(gross * (a.kind === 'fixa' ? 1 : 0.995), 'Resgate: ' + a.name);
    h.qty *= 1 - fraction;
    h.cost -= cost;
    if (fraction === 1 || h.qty * G.market[id].price < 0.01) delete G.holdings[id];
    return done('Resgate realizado.');
  }

  /* ---------- Banco ---------- */
  function deposit(amount) {
    amount = round(Number(amount));
    if (!validAmount(amount)) return fail('Informe um valor válido.');
    if (!canPay(amount)) return fail('Saldo insuficiente.');
    money(-amount, 'Depósito na poupança');
    G.savings = round(G.savings + amount);
    return done('Depósito realizado.');
  }
  function withdraw(amount) {
    amount = round(Number(amount));
    if (!validAmount(amount)) return fail('Informe um valor válido.');
    if (amount > G.savings + 0.001) return fail('Valor maior que o saldo da poupança.');
    amount = Math.min(amount, G.savings);
    G.savings = round(G.savings - amount);
    money(amount, 'Saque da poupança');
    return done('Saque realizado.');
  }
  const debt = () => sum(G.loans, l => l.balance);
  const creditLimit = () => Math.max(0, Math.max(500, (netWorth() + debt()) * 0.5 - debt()) - (netWorth() < 1000 ? debt() : 0));
  const loanMax = id => Math.floor(Math.min(byId(DATA.loans, id).max, creditLimit()));
  const installment = (value, rate, days) => value * rate / (1 - Math.pow(1 + rate, -days));
  function borrow(id, amount) {
    const t = byId(DATA.loans, id);
    amount = round(Number(amount));
    if (!t || !(amount >= 100) || !validAmount(amount)) return fail('O valor mínimo é R$ 100,00.');
    if (G.loans.length >= 5) return fail('Limite de 5 empréstimos ativos.');
    if (amount > loanMax(id)) return fail('Valor acima do seu limite de crédito.');
    G.loans.push({ id: G.nextId++, type: id, principal: amount, balance: amount, rate: t.rate, payment: round(installment(amount, t.rate, t.days)) });
    money(amount, 'Empréstimo: ' + t.name);
    return done('Crédito liberado. Parcelas diárias automáticas.');
  }
  function repay(loanId, fraction) {
    const l = G.loans.find(x => x.id === loanId);
    if (!l) return fail('Empréstimo não encontrado.');
    if (!(fraction > 0 && fraction <= 1)) return fail('Valor inválido.');
    const value = round(l.balance * fraction);
    if (!(value > 0)) return fail('Valor inválido.');
    if (!spend(value, 'Pagamento antecipado de dívida')) return fail('Saldo insuficiente.');
    l.balance = round(l.balance - value);
    if (l.balance < 0.01) G.loans = G.loans.filter(x => x !== l);
    return done('Pagamento registrado.');
  }

  /* ---------- Patrimônio ---------- */
  function assetsBreakdown() {
    return {
      caixa: G.money,
      poupanca: G.savings,
      empresas: sum(G.businesses, businessValue),
      imoveis: sum(G.properties, p => p.value),
      veiculos: sum(G.vehicles, v => v.value),
      investimentos: sum(DATA.assets, a => assetValue(a.id)),
      dividas: -debt()
    };
  }
  const netWorth = () => Object.values(assetsBreakdown()).reduce((a, b) => a + b, 0);

  /* Previsão diária de renda e despesa recorrentes */
  function flows() {
    let income = 0, expense = 0;
    G.businesses.forEach(b => { const r = report(b); income += r.revenue; expense += r.fixed + r.wages; });
    G.properties.forEach(p => { const f = propertyFlow(p); income += f.rent; expense += f.tax; });
    expense += sum(G.vehicles, v => vType(v).upkeep);
    G.loans.forEach(l => { expense += l.balance * l.rate; });
    income += G.savings * 0.00025;
    return { income, expense, profit: income - expense };
  }
  const snapshot = () => ({ day: G.day, worth: round(netWorth()), income: round(G.today.income), expense: round(G.today.expense) });

  /* ---------- Situações com escolha ---------- */
  const dayScale = b => baseRevenue(b.type) * levelMult(b.level);
  const typeScale = type => sum(G.businesses.filter(b => b.type === type), dayScale);
  const findRival = id => G.rivals.find(r => r.id === id);
  const optionOf = (key, id) => DATA.situations[key].options.find(o => o.id === id);
  const shieldFor = (scope, biz) => {
    if (scope === 'money' || scope === 'property') return 1;
    const b = findBusiness(biz);
    return (b ? managed(b) : G.businesses.some(managed)) ? 0.5 : 1;
  };
  const amountOf = (k, scale) => round((k || 0) * scale);
  /* O gerente reduz pela metade multas, consertos e quedas, nunca o preço de um investimento. */
  const costOf = (p, o) => amountOf(o.cost, p.scale) * (DATA.situations[p.key].scope === 'money' ? 1 : shieldFor(DATA.situations[p.key].scope, p.biz));
  const softened = (mult, on, shield) => (shield < 1 && (on === 'revenue' ? mult < 1 : mult > 1) ? 1 - (1 - mult) / 2 : mult);

  /* O que a tela deve prometer: os mesmos números que serão aplicados, já com a proteção do gerente */
  function preview(p, o) {
    const scope = DATA.situations[p.key].scope, shield = shieldFor(scope, p.biz);
    const effects = [o.effect, o.effect2].filter(Boolean).map(([label, mult, days]) => [label, softened(mult, DATA.effects[label].on, shield), days]);
    const value = k => { const v = amountOf(k, p.scale); return v < 0 && scope !== 'money' ? round(v * shield) : v; };
    return { effects, later: o.later && { days: o.later[0], chance: o.later[1], win: value(o.later[2]), lose: value(o.later[3]) }, protected: shield < 1 };
  }

  function choose(id, optionId) {
    const p = G.pending.find(x => x.id === id);
    if (!p) return fail('Essa decisão já foi encerrada.');
    const sit = DATA.situations[p.key], o = optionOf(p.key, optionId);
    if (!o) return fail('Opção inexistente.');
    const cost = round(costOf(p, o)), gain = amountOf(o.now, p.scale), shield = shieldFor(sit.scope, p.biz);
    if (cost > 0 && !canPay(cost)) return fail('Dinheiro insuficiente para esta escolha.');
    const b = findBusiness(p.biz), target = sit.scope === 'biz' ? p.biz : null;
    money(-cost, 'Decisão', true, true);
    money(gain, 'Decisão', true, true);
    [o.effect, o.effect2].filter(Boolean).forEach(([label, mult, days]) => {
      G.events.push({ target, mult: softened(mult, DATA.effects[label].on, shield), days, label });
    });
    if (o.later) G.later.push({ day: G.day + o.later[0], key: p.key, option: o.id, biz: p.biz, scale: p.scale, roll: Math.random(), shield: sit.scope === 'money' ? 1 : shield });
    if (o.morale && b) b.staff.forEach(s => { s.morale = o.morale; });
    if (o.price && b) G.businesses.filter(x => x.type === b.type).forEach(x => { x.price = o.price; });
    const r = findRival(p.ref);
    if (o.rival && r) r.power = Math.max(0, r.power + o.rival);
    if (o.vacant) { const prop = G.properties.find(x => x.id === p.ref); if (prop) prop.vacant = o.vacant; }
    G.pending = G.pending.filter(x => x !== p);
    G.stats.decisions++;
    const value = round(gain - cost);
    note(sit.title + (b ? ' em ' + b.name : '') + ': ' + o.label + '.', value > 0 ? 'gain' : value < 0 ? 'loss' : 'info', value);
    return done(o.later ? 'Decidido. O resultado chega em ' + o.later[0] + ' dias.' : 'Decisão aplicada.');
  }

  function settle(messages) {
    G.later.filter(x => x.day <= G.day).forEach(x => {
      const o = optionOf(x.key, x.option), [, chance, win, lose] = o.later, won = x.roll < chance;
      let value = amountOf(won ? win : lose, x.scale);
      if (value < 0) value = round(value * x.shield);
      money(value, 'Decisão', true, true);
      const text = DATA.situations[x.key].title + ': ' + (won ? 'deu certo' : 'não saiu como esperado') + '.';
      note(text, value > 0 ? 'gain' : value < 0 ? 'loss' : 'info', value);
      messages.push({ text, kind: value < 0 || !won ? 'loss' : 'gain' });
    });
    G.later = G.later.filter(x => x.day > G.day);
  }

  function offer(key, biz, ref, scale, messages) {
    if (G.pending.length >= 3) return;
    G.pending.push({ id: G.nextId++, key, day: G.day, biz, ref, scale: round(scale) });
    if (key !== 'concorrente') G.recent = [key, ...G.recent].slice(0, 6);
    G.stats.events++;
    messages.push({ text: 'Nova decisão: ' + DATA.situations[key].title, kind: 'info' });
  }

  /* Sorteia uma situação possível agora, sem repetir as últimas */
  function newSituation(messages) {
    const rented = G.properties.filter(p => pType(p).rent && !p.vacant);
    const staffed = G.businesses.filter(b => b.staff.length);
    const worth = netWorth();
    const possible = Object.keys(DATA.situations).filter(key => {
      const s = DATA.situations[key];
      if (G.recent.includes(key) || G.pending.some(p => p.key === key) || s.scope === 'rival') return false;
      if (s.scope === 'money') return worth >= 3000;
      if (s.scope === 'property') return rented.length > 0;
      return s.staff ? staffed.length > 0 : G.businesses.length > 0;
    });
    if (!possible.length) return;
    const key = pick(possible), s = DATA.situations[key];
    if (s.scope === 'money') return offer(key, 0, 0, Math.max(200, worth * 0.05), messages);
    if (s.scope === 'property') { const p = pick(rented); return offer(key, 0, p.id, p.value * pType(p).rent, messages); }
    if (s.scope === 'global') return offer(key, 0, 0, sum(G.businesses, dayScale), messages);
    const b = pick(s.staff ? staffed : G.businesses);
    return offer(key, b.id, 0, dayScale(b), messages);
  }

  /* ---------- Concorrentes ---------- */
  const campaignCost = r => Math.round(typeScale(r.type) * 2);
  const buyoutCost = r => Math.round(typeScale(r.type) * (10 + 100 * r.power));
  function campaign(id) {
    const r = findRival(id);
    if (!r) return fail('Concorrente não encontrado.');
    if (r.cool > G.day) return fail('Nova campanha em ' + (r.cool - G.day) + ' dias.');
    if (!spend(campaignCost(r), 'Campanha contra ' + DATA.rivalNames[r.name], true)) return fail('Dinheiro insuficiente.');
    r.power = Math.max(0, r.power - 0.06);
    r.cool = G.day + 20;
    return done('Campanha no ar: o concorrente perdeu força.');
  }
  function buyRival(id) {
    const r = findRival(id);
    if (!r) return fail('Concorrente não encontrado.');
    if (!spend(buyoutCost(r), 'Aquisição: ' + DATA.rivalNames[r.name])) return fail('Dinheiro insuficiente.');
    G.rivals = G.rivals.filter(x => x !== r);
    G.pending = G.pending.filter(p => !(p.key === 'concorrente' && p.ref === r.id));
    return done('Concorrente adquirido e fechado.');
  }
  function setPrice(bizId, price) {
    const b = findBusiness(bizId);
    if (!b || !byId(DATA.prices, price)) return fail('Estratégia inválida.');
    b.price = price;
    return done(byId(DATA.prices, price).name + ' em ' + b.name + '.');
  }
  function market(messages) {
    G.rivals.forEach(r => {
      const mine = G.businesses.filter(b => b.type === r.type);
      const pressure = mine.length && mine.every(b => b.price === 'baixo' || b.level >= 6);
      r.power = Math.max(0, Math.min(0.18, r.power + (pressure ? -0.001 : 0.0003)));
      if (r.units < 3 && (G.day - r.day) % 60 === 59 && Math.random() < 0.4) {
        r.units++;
        r.power = Math.min(0.18, r.power + 0.02);
        messages.push({ text: DATA.rivalNames[r.name] + ' abriu mais uma unidade.', kind: 'loss' });
      }
    });
    G.rivals.filter(r => r.power < 0.03 || G.day - r.day > 150).forEach(r => {
      const low = G.businesses.some(b => b.type === r.type && b.price === 'baixo');
      const text = DATA.rivalNames[r.name] + ' desistiu e fechou as portas.' + (low ? ' Você ainda está com preço baixo.' : '');
      note(text, 'info');
      messages.push({ text, kind: 'gain' });
      G.pending = G.pending.filter(p => !(p.key === 'concorrente' && p.ref === r.id));
      G.rivals = G.rivals.filter(x => x !== r);
    });
    if (G.day <= 40 || G.rivals.length >= 3 || Math.random() >= 0.006) return;
    const open = G.businesses.filter(b => !rivalOf(b.type));
    if (!open.length) return;
    const b = pick(open);
    const r = { id: G.nextId++, type: b.type, name: Math.floor(Math.random() * DATA.rivalNames.length), power: round(rnd(0.06, 0.12)), units: 1, day: G.day, cool: 0 };
    G.rivals.push(r);
    note(DATA.rivalNames[r.name] + ' abriu um negócio concorrente de ' + byId(DATA.businesses, r.type).name + '.', 'info');
    offer('concorrente', b.id, r.id, typeScale(r.type), messages);
  }

  /* Prazo vencido usa a opção padrão; um gerente com gestão automática decide no dia seguinte. */
  function deadlines(messages) {
    [...G.pending].forEach(p => {
      const options = DATA.situations[p.key].options, b = findBusiness(p.biz);
      let chosen = null;
      if (b && b.auto && holder(b, 'gerente') && G.day > p.day) {
        const o = options.find(x => x.adm);
        chosen = o && G.money >= costOf(p, o) * 3 ? o : options.find(x => x.def);
        messages.push({ text: 'O gerente decidiu: ' + chosen.label + '.', kind: 'info' });
      } else if (G.day - p.day >= 15) chosen = options.find(x => x.def);
      if (chosen) choose(p.id, chosen.id);
    });
  }

  /* Situações do dia: consequências, prazos, concorrentes, notícias da bolsa e uma nova escolha */
  function situations() {
    const messages = [];
    settle(messages);
    deadlines(messages);
    market(messages);
    if (G.day > 20 && Math.random() < 0.04 && G.pending.length < 2) newSituation(messages);
    if (G.day > 20 && Math.random() < 0.006) {
      const up = Math.random() < 0.5, text = up ? 'Bolsa em alta!' : 'Bolsa despencou!';
      DATA.assets.filter(a => a.kind !== 'fixa').forEach(a => { G.market[a.id].price *= up ? rnd(1.03, 1.1) : rnd(0.88, 0.97); });
      note(text, up ? 'gain' : 'loss');
      G.stats.events++;
      messages.push({ text, kind: up ? 'gain' : 'loss' });
    }
    return messages;
  }

  /* Cobrança forçada depois de 30 dias no vermelho */
  function liquidate() {
    const held = Object.keys(G.holdings)[0];
    if (G.savings > 0) return withdraw(G.savings);
    if (held) return redeem(held, 1);
    if (G.vehicles.length) return sellVehicle(G.vehicles[0].id);
    if (G.properties.length) return sellProperty(G.properties[0].id);
    if (G.businesses.length) {
      const worst = [...G.businesses].sort((a, b) => report(a).profit - report(b).profit)[0];
      return sellBusiness(worst.id);
    }
    return null;
  }

  /* ---------- Passagem do tempo ---------- */
  function tick() {
    inTick = true;
    try { return passDay(); } finally { inTick = false; }
  }
  function passDay() {
    const messages = [];
    G.day++;
    G.energy = Math.min(100, G.energy + 14);

    let revenue = 0, costs = 0, wages = 0;
    G.businesses.forEach(b => {
      const r = report(b);
      revenue += r.revenue; costs += r.fixed; wages += r.wages;
      workday(b);
    });
    G.properties.forEach(p => {
      const f = propertyFlow(p);
      revenue += f.rent; costs += f.tax;
      if (p.vacant > 0) p.vacant--;
    });
    costs += sum(G.vehicles, v => vType(v).upkeep);
    money(revenue, 'Receitas do dia', true, true);
    money(-costs, 'Despesas do dia', true, true);
    money(-wages, 'Salários do dia', true, true);
    monthly('Receitas e aluguéis', revenue);
    monthly('Custos, salários e impostos', -(round(costs) + round(wages)));

    if (G.savings > 0) {
      const interest = G.savings * 0.00025;
      const before = G.savings;
      G.savings = round(G.savings + interest);
      const gained = round(G.savings - before), m = month();
      G.today.income += gained; G.stats.earned += gained;
      m.opIn += gained; m.interest = round(m.interest + gained);
    }
    G.loans.forEach(l => {
      const interest = l.balance * l.rate;
      const paid = Math.min(l.payment, l.balance + interest);
      money(-paid, 'Parcela de empréstimo', false, true);
      monthly('Parcelas de empréstimos', -paid);
      G.today.expense += interest; G.stats.spent += interest; month().opOut += interest;
      l.balance = round(l.balance + interest - paid);
    });
    G.loans = G.loans.filter(l => l.balance >= 0.01);

    DATA.assets.forEach(a => {
      const m = G.market[a.id];
      if (a.kind === 'fixa') m.price *= 1 + a.rate;
      else {
        /* leve retorno à média evita preços absurdos em partidas longas */
        const fair = a.price * Math.exp(a.drift * G.day);
        m.price *= Math.exp(a.drift + a.vol * normal() + 0.004 * Math.log(fair / m.price));
        m.price = Math.max(0.5, m.price);
      }
      m.hist.push(round(m.price));
      if (m.hist.length > 60) m.hist.shift();
    });

    G.events.forEach(e => e.days--);
    G.events = G.events.filter(e => e.days > 0);

    if (G.day % 30 === 0) {
      let dividends = 0;
      DATA.assets.filter(a => a.kind === 'fii').forEach(a => { dividends += assetValue(a.id) * a.div; });
      if (dividends >= 0.01) money(dividends, 'Dividendos dos fundos imobiliários', true);
      G.properties.forEach(p => { const t = pType(p); p.value = Math.max(p.paid * 0.5, p.value * (1 + t.drift + t.vol * normal())); });
      G.vehicles.forEach(v => { v.value *= 1 - vType(v).dep; });
      const f = flows();
      if (f.income || f.expense) note('Fechamento do mês ' + (G.day / 30) + ' — lucro diário previsto: ' + f.profit.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), 'info');
    }
    if (G.day % 10 === 0) G.candidates = {};

    messages.push(...situations());

    if (G.money < 0) {
      const fee = -G.money * 0.004;
      money(-fee, 'Juros do cheque especial', true, true);
      monthly('Juros do cheque especial', -fee);
      G.negativeDays++;
      if (G.negativeDays === 1) messages.push({ text: 'Saldo negativo! Você tem 30 dias antes da cobrança forçada.', kind: 'loss' });
      if (G.negativeDays > 30 && liquidate()) messages.push({ text: 'O banco vendeu um bem para cobrir sua dívida.', kind: 'loss' });
    } else G.negativeDays = 0;

    messages.push(...checkAchievements());
    G.history.push(snapshot());
    if (G.history.length > 720) G.history.shift();
    G.today = emptyDay();
    return messages;
  }

  function checkAchievements() {
    const found = [];
    const worth = netWorth();
    G.stats.peak = Math.max(G.stats.peak, worth);
    DATA.achievements.forEach(a => {
      if (G.achievements[a.id] === undefined && a.test(G, worth)) {
        G.achievements[a.id] = G.day;
        money(a.reward, 'Prêmio: ' + a.name, true);
        found.push({ text: 'Conquista: ' + a.name, kind: 'gold' });
      }
    });
    return found;
  }

  /* Cada operação é "tudo ou nada": se falhar ou gerar valor impossível, o estado volta ao que era. */
  function atomic(operation, onFail) {
    return (...args) => {
      const before = JSON.stringify(G);
      try {
        const result = operation(...args);
        if (![G.money, G.savings, G.xp, G.energy, netWorth()].every(Number.isFinite) || G.savings < 0) throw new Error('estado inconsistente');
        return result;
      } catch (e) {
        Object.assign(G, JSON.parse(before));
        return onFail();
      }
    };
  }
  const refused = () => fail('Não foi possível concluir a operação. Nada foi alterado.');
  const safe = {};
  Object.entries({
    work, study, buyBusiness, upgradeBusiness, sellBusiness, refreshCandidates, hire, fire, train, raise, coach, promote, appoint, demote, setAuto, choose, campaign, buyRival, setPrice,
    buyProperty, reformProperty, sellProperty, buyVehicle, sellVehicle, invest, redeem, deposit, withdraw, borrow, repay
  }).forEach(([name, fn]) => { safe[name] = atomic(fn, refused); });

  return Object.freeze({
    get state() { return G; },
    newGame, load, tick, checkAchievements, level, xpFor, rank, jobPay, jobLock, work, study,
    unitsOf, businessPrice, businessLock, slots, upgradeCost, report, buyBusiness, upgradeBusiness, sellBusiness, businessValue,
    candidates, refreshCandidates, hireFee, hire, fire, trainCost, train, raise, choose, costOf, preview, campaign, campaignCost, buyRival, buyoutCost, setPrice, rivalOf, coachCost, coach, promotionLock, promote, postLock, appoint, demote, setAuto, managed,
    propertyPrice, propertyFlow, buyProperty, reformCost, reformProperty, sellProperty,
    vehicleBonus, buyVehicle, sellVehicle, assetValue, invest, redeem,
    deposit, withdraw, debt, creditLimit, loanMax, installment, borrow, repay,
    assetsBreakdown, netWorth, flows,
    ...safe,
    tick: atomic(tick, () => null),
    checkAchievements: atomic(checkAchievements, () => [])
  });
})();
