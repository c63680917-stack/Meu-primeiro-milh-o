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
      stats: { shifts: 0, hired: 0, fired: 0, earned: 0, spent: 0, peak: DATA.startMoney, events: 0 }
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

  /* Movimentações. "operating" diferencia renda/despesa de compra/venda de patrimônio. */
  function money(value, text, operating, silent) {
    if (!Number.isFinite(value)) throw new Error('valor inválido');
    value = round(value);
    if (!value) return;
    G.money = round(G.money + value);
    if (operating) {
      if (value > 0) { G.today.income += value; G.stats.earned += value; }
      else { G.today.expense -= value; G.stats.spent -= value; }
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
  const upgradeCost = b => Math.round(bType(b).cost * 0.45 * Math.pow(1.45, b.level - 1));
  const vehicleBonus = () => Math.min(0.12, sum(G.vehicles, v => byId(DATA.vehicles, v.type).bonus));
  const eventMult = b => G.events.reduce((m, e) => (!e.target || e.target === b.id ? m * e.mult : m), 1);

  function report(b) {
    const base = baseRevenue(b.type) * levelMult(b.level);
    let productivity = 0.7, fixedCut = 0;
    b.staff.forEach(s => {
      productivity += 0.05 * s.skill * (s.morale / 100) + (s.role === 'vendedor' ? 0.02 : 0);
      if (s.role === 'tecnico') fixedCut += 0.03;
    });
    const network = Math.min(0.3, 0.03 * (unitsOf(b.type) - 1));
    const bonus = 1 + network + vehicleBonus() + (G.courses.includes('mba') ? 0.05 : 0);
    const revenue = base * productivity * bonus * eventMult(b);
    const fixed = base * 0.5 * (1 - Math.min(0.15, fixedCut));
    const wages = sum(b.staff, s => s.wage);
    return { revenue, fixed, wages, profit: revenue - fixed - wages, productivity, network };
  }

  function buyBusiness(type) {
    const t = byId(DATA.businesses, type);
    if (!t) return fail('Negócio inexistente.');
    if (unitsOf(type) >= DATA.maxUnits) return fail('Limite de unidades atingido.');
    const price = businessPrice(type);
    if (!spend(price, 'Compra: ' + t.name)) return fail('Dinheiro insuficiente.');
    const n = unitsOf(type) + 1;
    G.businesses.push({ id: G.nextId++, type, name: t.name + (n > 1 ? ' — Filial ' + n : ''), level: 1, staff: [], invested: price });
    return done(n > 1 ? 'Nova filial aberta!' : 'Negócio aberto! Contrate funcionários para lucrar mais.');
  }
  const findBusiness = id => G.businesses.find(b => b.id === id);
  function upgradeBusiness(id) {
    const b = findBusiness(id);
    if (!b) return fail('Empresa não encontrada.');
    if (b.level >= DATA.maxLevel) return fail('Nível máximo.');
    const cost = upgradeCost(b);
    if (!spend(cost, 'Melhoria: ' + b.name)) return fail('Dinheiro insuficiente.');
    b.level++;
    b.invested += cost;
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
    return done('Empresa vendida.');
  }

  /* ---------- Funcionários ---------- */
  function makeCandidate(type) {
    const max = Math.random();
    const skill = max < 0.3 ? 1 : max < 0.55 ? 2 : max < 0.78 ? 3 : max < 0.93 ? 4 : 5;
    return {
      id: G.nextId++, name: pick(DATA.firstNames) + ' ' + pick(DATA.lastNames), role: pick(DATA.roles).id, skill, morale: 100,
      wage: round(Math.max(1, baseRevenue(type) * 0.012 * skill * rnd(0.8, 1.25)))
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
    G.stats.fired++;
    return done(s.name + ' foi desligado(a).');
  });
  const trainCost = s => Math.round(s.wage * 25);
  const train = (bizId, staffId) => withStaff(bizId, staffId, (b, s) => {
    if (s.skill >= 5) return fail('Habilidade máxima.');
    if (!spend(trainCost(s), 'Treinamento: ' + s.name, true)) return fail('Dinheiro insuficiente.');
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
    const fee = a.kind === 'fixa' ? 0 : amount * 0.005;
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

  /* ---------- Eventos ---------- */
  function randomEvent() {
    const messages = [];
    const say = (text, kind, value) => { note(text, kind, value); messages.push({ text, kind }); G.stats.events++; };
    if (G.businesses.length) {
      const b = pick(G.businesses), r = report(b);
      const shield = b.staff.some(s => s.role === 'gerente') ? 0.5 : 1;
      const scale = baseRevenue(b.type) * levelMult(b.level);
      const kind = Math.floor(Math.random() * 7);
      const boost = (target, mult, days, label) => G.events.push({ target, mult, days, label });
      const charge = (v, text) => { const value = round(-v * shield); money(value, text, true, true); say(text + (shield < 1 ? ' (gerente reduziu o prejuízo)' : ''), 'loss', value); };
      if (kind === 0) { boost(b.id, 1.5, 15, 'Viralizou'); say('' + b.name + ' viralizou! +50% de receita por 15 dias.', 'gain'); }
      else if (kind === 1) charge(scale * 2, 'Equipamento quebrado em ' + b.name);
      else if (kind === 2) charge(scale * 1.5, 'Multa da fiscalização em ' + b.name);
      else if (kind === 3) { boost(null, 1.2, 20, 'Economia aquecida'); say('Economia aquecida: +20% em todas as empresas por 20 dias.', 'gain'); }
      else if (kind === 4) { boost(null, 1 - 0.18 * shield, 20, 'Crise econômica'); say('Crise econômica: vendas em queda por 20 dias.', 'loss'); }
      else if (kind === 5) { const v = round(r.revenue * 3); money(v, 'Grande encomenda', true, true); say('Grande encomenda para ' + b.name + '!', 'gain', v); }
      else if (b.staff.length) { pick(b.staff).morale = 60; say('Um funcionário de ' + b.name + ' está desmotivado.', 'loss'); }
    }
    if (G.properties.length && Math.random() < 0.3) {
      const p = pick(G.properties);
      if (pType(p).rent && !p.vacant) { p.vacant = Math.round(rnd(8, 25)); say('Inquilino saiu: ' + pType(p).name + ' vago por ' + p.vacant + ' dias.', 'loss'); }
    }
    if (Math.random() < 0.15) {
      const up = Math.random() < 0.5;
      DATA.assets.filter(a => a.kind !== 'fixa').forEach(a => { G.market[a.id].price *= up ? rnd(1.03, 1.1) : rnd(0.88, 0.97); });
      say(up ? 'Bolsa em alta!' : 'Bolsa despencou!', up ? 'gain' : 'loss');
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
    const messages = [];
    G.day++;
    G.energy = Math.min(100, G.energy + 14);

    let revenue = 0, costs = 0;
    G.businesses.forEach(b => {
      const r = report(b);
      revenue += r.revenue; costs += r.fixed + r.wages;
      b.staff.forEach(s => { s.morale = Math.max(50, s.morale - 0.05); });
    });
    G.properties.forEach(p => {
      const f = propertyFlow(p);
      revenue += f.rent; costs += f.tax;
      if (p.vacant > 0) p.vacant--;
    });
    costs += sum(G.vehicles, v => vType(v).upkeep);
    money(revenue, 'Receitas do dia', true, true);
    money(-costs, 'Despesas do dia', true, true);
    monthly('Receitas e aluguéis', revenue);
    monthly('Custos, salários e impostos', -costs);

    if (G.savings > 0) {
      const interest = G.savings * 0.00025;
      G.savings = round(G.savings + interest);
      G.today.income += interest; G.stats.earned += interest;
    }
    G.loans.forEach(l => {
      const interest = l.balance * l.rate;
      const paid = Math.min(l.payment, l.balance + interest);
      money(-paid, 'Parcela de empréstimo', false, true);
      monthly('Parcelas de empréstimos', -paid);
      G.today.expense += interest; G.stats.spent += interest;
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

    if (G.day > 20 && Math.random() < 0.035) messages.push(...randomEvent());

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
    work, study, buyBusiness, upgradeBusiness, sellBusiness, refreshCandidates, hire, fire, train, raise,
    buyProperty, reformProperty, sellProperty, buyVehicle, sellVehicle, invest, redeem, deposit, withdraw, borrow, repay
  }).forEach(([name, fn]) => { safe[name] = atomic(fn, refused); });

  return Object.freeze({
    get state() { return G; },
    newGame, load, tick, checkAchievements, level, xpFor, rank, jobPay, jobLock, work, study,
    unitsOf, businessPrice, slots, upgradeCost, report, buyBusiness, upgradeBusiness, sellBusiness, businessValue,
    candidates, refreshCandidates, hireFee, hire, fire, trainCost, train, raise,
    propertyPrice, propertyFlow, buyProperty, reformCost, reformProperty, sellProperty,
    vehicleBonus, buyVehicle, sellVehicle, assetValue, invest, redeem,
    deposit, withdraw, debt, creditLimit, loanMax, installment, borrow, repay,
    assetsBreakdown, netWorth, flows,
    ...safe,
    tick: atomic(tick, () => null),
    checkAchievements: atomic(checkAchievements, () => [])
  });
})();
