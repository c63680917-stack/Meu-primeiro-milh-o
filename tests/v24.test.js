'use strict';
/* Testes dos sistemas da 2.4, sem navegador: node tests/v24.test.js */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const js = f => fs.readFileSync(path.join(__dirname, '..', 'www', 'js', f), 'utf8');
const store = new Map();
global.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
const { DATA, Security, Engine } = new Function(js('data.js') + js('security.js') + js('engine.js') + 'return { DATA, Security, Engine };')();
const clone = o => JSON.parse(JSON.stringify(o));
const G = () => Engine.state;
let total = 0;
const test = (name, fn) => { fn(); total++; console.log('ok  ' + name); };
const valid = () => {
  const r = Security.sanitize(G());
  assert.ok(r.ok, 'estado recusado: ' + r.reason);
  assert.deepStrictEqual(clone(r.state), clone(G()), 'a validação mudou algum valor');
};
const company = (type = 'loja', money = 1e7) => {
  Engine.newGame();
  G().money = money;
  Engine.buyBusiness(type);
  const b = G().businesses[0];
  Engine.hire(b.id, Engine.candidates(b.id)[0].id);
  const s = b.staff[0];
  Object.assign(s, { skill: 4, trait: 'comunicativo', morale: 100 });
  return { b, s };
};

/* ---------- Funcionários ---------- */
test('candidatos têm personalidade e pontos fortes variados', () => {
  company();
  const seen = new Set(), strong = new Set();
  for (let i = 0; i < 60; i++) {
    Engine.refreshCandidates(G().businesses[0].id);
    Engine.candidates(G().businesses[0].id).forEach(c => {
      seen.add(c.trait);
      Object.entries(c.attrs).forEach(([k, v]) => { if (v) strong.add(k); });
    });
  }
  assert.strictEqual(seen.size, DATA.traits.length);
  assert.strictEqual(strong.size, DATA.attrs.length);
  valid();
});

test('treinos por área custam dinheiro, melhoram a empresa e têm teto', () => {
  const { b, s } = company('oficina');
  s.attrs.tecnica = 0;
  const before = Engine.report(b).revenue, money = G().money, wage = s.wage, cost = Engine.coachCost(b, s, 'tecnica');
  assert.ok(Engine.coach(b.id, s.id, 'tecnica').ok);
  assert.ok(Engine.report(G().businesses[0]).revenue > before);
  assert.ok(Math.abs(money - G().money - cost) < 0.01);
  assert.ok(G().businesses[0].staff[0].wage > wage);
  for (let i = 0; i < 9; i++) Engine.coach(b.id, s.id, 'tecnica');
  assert.strictEqual(G().businesses[0].staff[0].attrs.tecnica, 5);
  assert.strictEqual(Engine.coach(b.id, s.id, 'inexistente').ok, false);
  valid();
});

test('promoção exige experiência; gerente nomeado rende mais e reduz a perda de moral', () => {
  const { b, s } = company();
  assert.strictEqual(Engine.promote(b.id, s.id).ok, false);
  assert.strictEqual(Engine.appoint(b.id, s.id, 'gerente').ok, false);
  for (let d = 0; d < 95; d++) Engine.tick();
  const p = G().businesses[0].staff[0];
  assert.ok(p.xp >= 90);
  p.morale = 100;
  assert.ok(Engine.promote(b.id, p.id).ok);
  assert.ok(Engine.promote(b.id, p.id).ok);
  G().businesses[0].staff[0].attrs.gestao = 3;
  const before = Engine.report(G().businesses[0]);
  assert.ok(Engine.appoint(b.id, p.id, 'gerente').ok);
  assert.ok(Engine.report(G().businesses[0]).productivity > before.productivity);
  assert.ok(Engine.setAuto(b.id).ok);
  for (let d = 0; d < 40; d++) Engine.tick();
  assert.ok(G().businesses[0].staff.length > 1, 'o gerente deveria preencher vagas');
  valid();
  assert.ok(Engine.demote(b.id, p.id).ok);
  assert.strictEqual(G().businesses[0].auto, false);
});
/* ---------- Eventos com escolhas ---------- */
const offer = (key, extra = {}) => {
  const b = G().businesses[0];
  const p = { id: G().nextId++, key, day: G().day, biz: DATA.situations[key].scope === 'biz' && b ? b.id : 0, ref: 0, scale: 1000, ...extra };
  G().pending.push(p);
  return p;
};

test('toda situação tem escolha gratuita padrão e efeitos conhecidos', () => {
  for (const [key, s] of Object.entries(DATA.situations)) {
    assert.ok(s.options.length >= 2, key);
    const def = s.options.filter(o => o.def);
    assert.ok(def.length === 1 && !def[0].cost, key + ': opção padrão sem custo');
    for (const o of s.options) for (const e of [o.effect, o.effect2].filter(Boolean)) {
      assert.ok(DATA.effects[e[0]].mults.includes(e[1]), key + ' ' + o.id);
    }
  }
});

test('cada escolha de cada situação aplica o que promete e mantém o extrato certo', () => {
  for (const [key, s] of Object.entries(DATA.situations)) {
    for (const o of s.options) {
      company('loja', 1e6);
      G().log.length = 0;
      const start = G().money;
      const p = offer(key);
      const cost = Engine.costOf(p, o);
      assert.ok(Engine.choose(p.id, o.id).ok, key + ' ' + o.id);
      assert.ok(Math.abs(start - G().money - cost + (o.now || 0) * 1000) < 0.01, key + ' ' + o.id + ' dinheiro');
      assert.strictEqual(G().pending.length, 0);
      assert.strictEqual(Engine.choose(p.id, o.id).ok, false, 'não pode decidir duas vezes');
      assert.ok(Math.abs(G().money - start - G().log.reduce((t, l) => t + l.value, 0)) < 0.01);
      assert.strictEqual(G().later.length, o.later ? 1 : 0);
      valid();
    }
  }
});

test('consequência chega só no prazo, para o bem ou para o mal', () => {
  for (const [roll, gain] of [[0.1, 4500], [0.99, 1000]]) {
    company('loja', 1e6);
    const p = offer('pedido');
    Engine.choose(p.id, 'aceitar');
    G().later[0].roll = roll;
    const random = Math.random;
    Math.random = () => 0.999;
    try {
      for (let d = 0; d < 9; d++) Engine.tick();
      assert.strictEqual(G().later.length, 1);
      Engine.tick();
    } finally { Math.random = random; }
    assert.strictEqual(G().later.length, 0);
    assert.ok(G().log.some(l => l.text.startsWith('Pedido grande') && l.value === gain), 'valor esperado ' + gain);
  }
});

test('sem dinheiro a escolha paga é recusada e o prazo vencido usa a padrão', () => {
  company('loja', 1e6);
  const p = offer('equipamento');
  G().money = 1;
  assert.strictEqual(Engine.choose(p.id, 'trocar').ok, false);
  assert.strictEqual(G().pending.length, 1);
  const random = Math.random;
  Math.random = () => 0.999;
  try { for (let d = 0; d < 15; d++) Engine.tick(); } finally { Math.random = random; }
  assert.strictEqual(G().pending.length, 0);
});

test('o que a tela promete é o que acontece, com gerente; vender o bem encerra a decisão', () => {
  const { b, s } = company('loja', 1e7);
  Object.assign(s, { grade: 2 });
  s.attrs.gestao = 3;
  assert.ok(Engine.appoint(b.id, s.id, 'gerente').ok);
  const p = offer('fiscalizacao');
  const o = DATA.situations.fiscalizacao.options.find(x => x.id === 'recorrer');
  assert.strictEqual(Engine.preview(p, o).later.lose, -1000);
  assert.ok(Engine.choose(p.id, 'recorrer').ok);
  G().later[0].roll = 0.99;
  const random = Math.random;
  Math.random = () => 0.999;
  try { for (let d = 0; d < 15; d++) Engine.tick(); } finally { Math.random = random; }
  assert.ok(G().log.some(l => l.value === -1000));
  Engine.buyProperty('casa');
  const home = G().properties[0];
  offer('inquilino', { ref: home.id });
  offer('energia');
  Engine.sellProperty(home.id);
  assert.ok(!G().pending.some(x => x.key === 'inquilino'));
  Engine.sellBusiness(G().businesses[0].id);
  assert.strictEqual(G().pending.length, 0);
  valid();
});

test('concorrente reduz vendas; preço, campanha e aquisição reagem', () => {
  const { b } = company('loja', 1e8);
  const clean = Engine.report(b).revenue;
  G().rivals.push({ id: G().nextId++, type: 'loja', name: 0, power: 0.2, units: 1, day: 0, cool: 0 });
  const hit = Engine.report(b).revenue;
  assert.ok(hit < clean * 0.85);
  Engine.setPrice(b.id, 'baixo');
  assert.ok(Engine.report(G().businesses[0]).revenue > hit, 'preço baixo ajuda contra concorrente');
  Engine.setPrice(b.id, 'alto');
  assert.ok(Engine.report(G().businesses[0]).revenue < hit, 'premium sofre mais com concorrente');
  Engine.setPrice(b.id, 'normal');
  const r = G().rivals[0];
  assert.ok(Engine.campaign(r.id).ok);
  assert.strictEqual(Engine.campaign(r.id).ok, false);
  assert.ok(Engine.report(G().businesses[0]).revenue > hit);
  valid();
  assert.ok(Engine.buyRival(G().rivals[0].id).ok);
  assert.strictEqual(G().rivals.length, 0);
  assert.ok(Math.abs(Engine.report(G().businesses[0]).revenue - clean) < 0.01);
});

test('partidas longas com decisões nunca são recusadas e não repetem situações em sequência', () => {
  const keys = new Set();
  for (let run = 0; run < 12; run++) {
    Engine.newGame();
    G().money = 10 ** (5 + (run % 6));
    DATA.businesses.slice(0, 5).forEach(t => Engine.buyBusiness(t.id));
    Engine.buyProperty('casa'); Engine.buyProperty('kitnet');
    for (let d = 0; d < 2500; d++) {
      Engine.tick();
      const b = G().businesses[d % Math.max(1, G().businesses.length)];
      if (b && d % 40 === 0) {
        const c = Engine.candidates(b.id)[0];
        Engine.hire(b.id, c.id);
        const s = b.staff[0];
        if (s) { Engine.promote(b.id, s.id); Engine.coach(b.id, s.id, 'gestao'); Engine.appoint(b.id, s.id, 'gerente'); if (run % 2) Engine.setAuto(b.id); }
      }
      const p = G().pending[0];
      if (p && run % 3) {
        keys.add(p.key);
        const options = DATA.situations[p.key].options;
        Engine.choose(p.id, options[d % options.length].id);
      }
      if (G().rivals[0] && d % 90 === 0) Engine.campaign(G().rivals[0].id);
      assert.strictEqual(new Set(G().recent.slice(0, 5)).size, Math.min(5, G().recent.length), 'repetiu cedo demais');
      if (d % 250 === 0) valid();
    }
    valid();
  }
  assert.ok(keys.size >= 12, 'variedade: ' + keys.size);
});

/* ---------- Revisão: extrato, dias e cargos ---------- */
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= Math.max(0.05, Math.abs(b) * 1e-9), `${msg}: ${a} x ${b}`);

test('o resumo mensal fecha com o saldo e com o histórico diário, com tudo ligado', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const random = Math.random;
    let n = seed * 104729;
    Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
    try {
      Engine.newGame();
      for (let d = 0; d < 400; d++) {
        if (d === 3) { G().money = 3e5; G().months = []; ['barraca', 'barraca', 'loja', 'lanchonete'].forEach(x => Engine.buyBusiness(x)); Engine.buyProperty('casa'); Engine.buyVehicle('hatch'); }
        const b = G().businesses[d % Math.max(1, G().businesses.length)];
        Engine.work('panfleto');
        if (b && d % 20 === 5) { Engine.hire(b.id, Engine.candidates(b.id)[0].id); if (b.staff[0]) Engine.coach(b.id, b.staff[0].id, 'vendas'); }
        if (d % 50 === 10) { Engine.invest('TECH', 500); Engine.deposit(1000); Engine.borrow('micro', 300); }
        if (d % 50 === 40) { Engine.redeem('TECH', 1); Engine.withdraw(500); if (G().loans[0]) Engine.repay(G().loans[0].id, 1); }
        if (G().pending[0] && d % 3 === 0) { const p = G().pending[0]; Engine.choose(p.id, DATA.situations[p.key].options[0].id); }
        Engine.tick();
        const m = G().months[G().months.length - 1];
        near(m.open + sum(m.in) - sum(m.out), G().money, `semente ${seed} dia ${d}`);
      }
      const months = G().months;
      months.slice(1).forEach((m, i) => near(months[i].open + sum(months[i].in) - sum(months[i].out), m.open, 'mês ligado ao seguinte'));
      months.filter(m => m.from === (m.n - 1) * 30 + 1 && m.n * 30 <= G().day).forEach(m => {
        const days = G().history.filter(h => h.day >= m.from && h.day <= m.n * 30);
        assert.strictEqual(days.length, 30);
        assert.ok(Math.abs(days.reduce((t, h) => t + h.income, 0) - m.opIn) < 0.5, `receitas do mês ${m.n}`);
        assert.ok(Math.abs(days.reduce((t, h) => t + h.expense, 0) - m.opOut) < 0.5, `despesas do mês ${m.n}`);
      });
      assert.ok(!months.some(m => m.in.outros || m.out.outros), 'movimentação sem categoria');
      assert.ok(months.some(m => m.out.salarios) && months.some(m => m.interest) && months.some(m => m.in.premios));
      valid();
    } finally { Math.random = random; }
  }
});

test('a contagem de dias é uma só: histórico, meses e prazos acompanham o jogo', () => {
  Engine.newGame();
  for (let d = 1; d <= 218; d++) {
    Engine.tick();
    assert.strictEqual(G().day, d, 'dias completados');
    assert.strictEqual(G().history[G().history.length - 1].day, d);
  }
  Engine.work('panfleto');
  const m = G().months[G().months.length - 1];
  assert.strictEqual(m.n, Math.ceil((G().day + 1) / 30), 'o turno entra no mês do dia mostrado no topo (219)');
  const r = Security.open(Security.seal(G()));
  assert.strictEqual(r.state.day, 218);
});

test('trocar de cargo não recupera moral de graça nem conta como promoção', () => {
  const { b, s } = company('loja', 1e7);
  Object.assign(s, { grade: 2, morale: 60 });
  s.attrs.gestao = 3;
  for (let i = 0; i < 30; i++) { Engine.appoint(b.id, s.id, 'gerente'); Engine.demote(b.id, s.id); }
  assert.ok(G().businesses[0].staff[0].morale <= 60);
  assert.strictEqual(G().stats.promoted, 0);
  Engine.appoint(b.id, s.id, 'gerente');
  Engine.setAuto(b.id);
  Engine.fire(b.id, s.id);
  assert.strictEqual(G().businesses[0].auto, false);
  valid();
});

test('o gerente contrata o candidato mais habilidoso', () => {
  const { b, s } = company('loja', 1e8);
  for (let i = 0; i < 5; i++) Engine.upgradeBusiness(b.id);
  Object.assign(s, { grade: 2 });
  s.attrs.gestao = 3;
  Engine.appoint(b.id, s.id, 'gerente');
  Engine.setAuto(b.id);
  while (G().day % 10 !== 9) Engine.tick();
  const pool = Engine.candidates(b.id), best = Math.max(...pool.map(c => c.skill));
  Engine.tick();
  const staff = G().businesses[0].staff;
  assert.strictEqual(staff.length, 2);
  assert.strictEqual(staff[1].skill, best);
});

console.log(`\n${total} testes passaram.`);

/* ---------- Conteúdo de longo prazo ---------- */
test('novas profissões e cursos: requisitos valem e os bônus funcionam', () => {
  Engine.newGame();
  G().money = 1e9;
  assert.strictEqual(Engine.work('programador').ok, false);
  assert.strictEqual(Engine.study('governanca').ok, false, 'exige MBA antes');
  ['tecnico', 'faculdade', 'mba'].forEach(c => assert.ok(Engine.study(c).ok));
  Engine.buyBusiness('loja');
  const b = G().businesses[0], cost = Engine.upgradeCost(b), fixed = Engine.report(b).fixed;
  assert.ok(Engine.study('engenharia').ok && Engine.study('tecnologia').ok && Engine.study('financas').ok);
  assert.ok(Engine.upgradeCost(G().businesses[0]) < cost);
  assert.ok(Engine.report(G().businesses[0]).fixed < fixed);
  Engine.upgradeBusiness(G().businesses[0].id);
  Engine.invest('TECH', 1000);
  assert.ok(Math.abs(G().holdings.TECH.qty * G().market.TECH.price - 1000) < 0.01, 'sem taxa');
  G().xp = 1e6; G().energy = 100;
  assert.ok(Engine.work('programador').ok);
  valid();
});

test('empresas avançadas exigem curso, empresa anterior e gerentes', () => {
  Engine.newGame();
  G().money = 1e13;
  assert.strictEqual(Engine.buyBusiness('logistica').ok, false);
  DATA.courses.forEach(c => Engine.study(c.id));
  assert.strictEqual(G().courses.length, DATA.courses.length);
  const grow = (type, level) => {
    assert.ok(Engine.buyBusiness(type).ok, type + ': ' + Engine.businessLock(type));
    const b = G().businesses.find(x => x.type === type);
    for (let i = 1; i < level; i++) Engine.upgradeBusiness(b.id);
    Engine.hire(b.id, Engine.candidates(b.id)[0].id);
    const s = G().businesses.find(x => x.id === b.id).staff[0];
    Object.assign(s, { grade: 2, morale: 100 });
    s.attrs.gestao = 3;
    assert.ok(Engine.appoint(b.id, s.id, 'gerente').ok);
  };
  grow('industria', 4);
  grow('logistica', 3);
  assert.strictEqual(Engine.buyBusiness('aerea').ok, false);
  grow('tecnologia', 3);
  grow('aerea', 3);
  grow('usina', 1);
  Engine.tick();
  for (const id of ['alto', 'alto4']) assert.ok(G().achievements[id] !== undefined, id);
  valid();
});

test('conquistas novas pagam uma única vez e ficam no salvamento', () => {
  company('loja', 2e10);
  Engine.tick();
  assert.ok(G().achievements.b10 !== undefined);
  const prizes = () => G().log.filter(l => l.text === 'Prêmio: Dez bilhões').length;
  assert.strictEqual(prizes(), 1);
  const saved = Security.open(Security.seal(G()));
  assert.ok(Engine.load(saved.state));
  Engine.tick();
  assert.strictEqual(prizes(), 1);
});

/* ---------- Compatibilidade ---------- */
test('salvamento da 2.3 é carregado sem perder nada e ganha os campos novos', () => {
  company('loja', 1e6);
  Engine.tick();
  const old = clone(G());
  delete old.pending; delete old.later; delete old.rivals; delete old.recent; delete old.months;
  delete old.stats.promoted; delete old.stats.decisions;
  old.businesses.forEach(b => {
    delete b.auto; delete b.price;
    b.staff.forEach(s => { delete s.trait; delete s.attrs; delete s.xp; delete s.grade; delete s.post; });
  });
  Object.values(old.candidates).forEach(list => list.forEach(s => { delete s.trait; delete s.attrs; delete s.xp; delete s.grade; delete s.post; }));
  old.events = [{ target: null, mult: 0.91, days: 12, label: 'Crise econômica' }];
  const r = Security.open(Security.seal(old));
  assert.ok(r.ok, r.reason);
  for (const k of ['money', 'savings', 'day', 'xp', 'courses', 'loans', 'properties', 'vehicles', 'achievements', 'log', 'events']) assert.deepStrictEqual(r.state[k], old[k], k);
  assert.strictEqual(r.state.businesses[0].staff[0].name, old.businesses[0].staff[0].name);
  assert.strictEqual(r.state.businesses[0].staff[0].wage, old.businesses[0].staff[0].wage);
  assert.deepStrictEqual(Security.open(Security.seal(old)).state, r.state, 'migração sempre igual');
  store.clear();
  const raw = Security.seal(old);
  store.set(Security.KEY, raw);
  assert.ok(Security.save(Security.load().state));
  assert.strictEqual(store.get('meuPrimeiroMilhao.save.v23'), raw, 'cópia intacta da 2.3');
  assert.ok(Engine.load(r.state));
  for (let d = 0; d < 100; d++) Engine.tick();
  valid();
});

test('comprar e vender nunca gera lucro, nem com os descontos dos cursos', () => {
  Engine.newGame();
  G().money = 1e13;
  DATA.courses.forEach(c => Engine.study(c.id));
  for (const t of DATA.businesses.filter(x => !x.advanced)) {
    const before = G().money;
    Engine.buyBusiness(t.id);
    const b = G().businesses[0];
    for (let i = 0; i < 9; i++) Engine.upgradeBusiness(b.id);
    Engine.sellBusiness(b.id);
    assert.ok(G().money < before, t.id);
  }
  const before = G().money;
  Engine.invest('TECH', 1e6);
  Engine.redeem('TECH', 1);
  assert.ok(G().money <= before + 0.01);
});

test('dados novos adulterados são recusados', () => {
  company('loja', 1e6);
  offer('energia');
  const base = clone(G());
  const attacks = [
    s => { s.businesses[0].staff[0].attrs.vendas = 99; }, s => { s.businesses[0].staff[0].trait = '<x>'; },
    s => { s.businesses[0].staff[0].post = 'dono'; }, s => { s.businesses[0].price = 'gratis'; },
    s => { s.pending[0].scale = -1; }, s => { s.pending[0].key = 'hack'; },
    s => { s.later = [{ day: s.day + 1, key: 'pedido', option: 'recusar', biz: 0, scale: 1, roll: 0, shield: 1 }]; },
    s => { s.rivals = [{ id: s.nextId - 1, type: 'loja', name: 0, power: 5, units: 1, day: 0, cool: 0 }]; },
    s => { s.events = [{ target: null, mult: 99, days: 5, label: 'Viralizou' }]; }
  ];
  attacks.forEach((attack, i) => { const s = clone(base); attack(s); assert.ok(!Security.sanitize(s).ok, 'aceitou o ataque ' + i); });
});

console.log(`\n${total} testes passaram.`);
