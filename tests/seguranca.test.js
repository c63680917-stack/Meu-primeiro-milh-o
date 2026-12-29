'use strict';
/* Testes das regras de segurança, sem navegador: node tests/seguranca.test.js */
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const crypto = require('crypto');

const js = f => fs.readFileSync(path.join(__dirname, '..', 'www', 'js', f), 'utf8');
const store = new Map();
global.localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
const { DATA, Security, Engine } = new Function(js('data.js') + js('security.js') + js('engine.js') + 'return { DATA, Security, Engine };')();
const clone = o => JSON.parse(JSON.stringify(o));
const KEY = 'meuPrimeiroMilhao.save.v2';
let total = 0;
const test = (name, fn) => { fn(); total++; console.log('ok  ' + name); };
const G = () => Engine.state;

test('SHA-256 e HMAC conferem com a biblioteca do Node', () => {
  for (const t of ['', 'abc', 'a'.repeat(55), 'a'.repeat(64), 'ção R$ '.repeat(500)]) {
    assert.strictEqual(Security.sha256(t), crypto.createHash('sha256').update(t).digest('hex'));
    assert.strictEqual(Security.hmac('chave', t), crypto.createHmac('sha256', 'chave').update(t).digest('hex'));
  }
});

test('partidas longas e aleatórias nunca são recusadas pela validação', () => {
  let checks = 0;
  for (let run = 0; run < 25; run++) {
    Engine.newGame();
    const rnd = n => Math.floor(Math.random() * n);
    const pick = a => a[rnd(a.length)];
    if (run % 2) G().money = 10 ** (4 + rnd(10));
    for (let step = 0; step < 1500; step++) {
      const b = pick(G().businesses), s = b && pick(b.staff);
      pick([
        () => Engine.work(pick(DATA.jobs).id), () => Engine.study(pick(DATA.courses).id),
        () => Engine.buyBusiness(pick(DATA.businesses).id), () => b && Engine.upgradeBusiness(b.id),
        () => b && rnd(5) === 0 && Engine.sellBusiness(b.id), () => b && Engine.refreshCandidates(b.id),
        () => b && Engine.hire(b.id, pick(Engine.candidates(b.id)).id), () => s && Engine.fire(b.id, s.id),
        () => s && Engine.train(b.id, s.id), () => s && Engine.raise(b.id, s.id),
        () => Engine.buyProperty(pick(DATA.properties).id), () => G().properties.length && Engine.reformProperty(pick(G().properties).id),
        () => G().properties.length && rnd(5) === 0 && Engine.sellProperty(pick(G().properties).id),
        () => Engine.buyVehicle(pick(DATA.vehicles).id), () => G().vehicles.length && Engine.sellVehicle(pick(G().vehicles).id),
        () => Engine.invest(pick(DATA.assets).id, 10 + Math.random() * Math.max(0, G().money) * 0.3),
        () => Engine.redeem(pick(DATA.assets).id, pick([0.5, 1])),
        () => Engine.deposit(Math.random() * G().money), () => Engine.withdraw(Math.random() * G().savings),
        () => Engine.borrow(pick(DATA.loans).id, 100 + Math.random() * Engine.creditLimit()),
        () => G().loans.length && Engine.repay(pick(G().loans).id, pick([0.25, 1])),
        ...Array(12).fill(() => Engine.tick())
      ])();
      if (step % 100 === 99) {
        const r = Security.sanitize(G());
        assert.ok(r.ok, `recusou partida legítima: ${r.reason}`);
        assert.deepStrictEqual(clone(r.state), clone(G()), 'a validação mudou algum valor');
        checks++;
      }
    }
    for (let d = 0; d < 1500; d++) Engine.tick();
    assert.ok(Security.sanitize(G()).ok, 'recusou partida longa: ' + Security.sanitize(G()).reason);
  }
  assert.ok(checks > 300);
});

const sample = () => {
  Engine.newGame();
  G().money = 1e6;
  Engine.buyBusiness('barraca');
  const id = G().businesses[0].id;
  Engine.hire(id, Engine.candidates(id)[0].id);
  Engine.buyProperty('casa');
  Engine.buyVehicle('hatch');
  Engine.borrow('micro', 500);
  Engine.tick();
  return clone(G());
};

test('valores impossíveis são recusados', () => {
  const base = sample();
  const attacks = {
    'saldo em texto': s => { s.money = '999999'; }, 'saldo nulo (NaN)': s => { s.money = null; },
    'saldo gigante': s => { s.money = 1e301; }, 'energia': s => { s.energy = 1e9; },
    'nível negativo': s => { s.businesses[0].level = -50; }, 'nível acima do máximo': s => { s.businesses[0].level = 99; },
    'HTML no nome do funcionário': s => { s.businesses[0].staff[0].name = '<img src=x onerror=alert(1)>'; },
    'HTML no nome da empresa': s => { s.businesses[0].name = '<b>x</b>'; },
    'id com aspas': s => { s.businesses[0].id = '1" autofocus="'; },
    'id repetido': s => { s.properties[0].id = s.businesses[0].id; },
    'empresa inexistente': s => { s.businesses[0].type = '__proto__'; },
    'equipe acima das vagas': s => { s.businesses[0].staff = Array(9).fill(s.businesses[0].staff[0]); },
    'empresa com valor inflado': s => { s.businesses[0].invested = 1e12; },
    'veículo valorizado': s => { s.vehicles[0].value = 1e12; },
    'habilidade 50': s => { s.businesses[0].staff[0].skill = 50; },
    'conquista inventada': s => { s.achievements.hack = 0; },
    'contador de turnos': s => { s.stats.shifts = 500; },
    'sem mercado': s => { delete s.market; }, 'lista no lugar de objeto': s => { s.holdings = []; }
  };
  for (const [name, attack] of Object.entries(attacks)) {
    const s = clone(base);
    attack(s);
    assert.ok(!Security.sanitize(s).ok, 'aceitou: ' + name);
    assert.ok(!Engine.load(s), 'o jogo carregou: ' + name);
  }
  for (const junk of [null, 1, 'x', [], {}]) assert.ok(!Security.sanitize(junk).ok);
});

test('juros e parcela falsos são substituídos pelos do catálogo; campos extras são descartados', () => {
  const s = sample();
  s.loans[0].rate = 0;
  s.loans[0].payment = 0;
  s.admin = true;
  const r = Security.sanitize(s).state;
  assert.strictEqual(r.loans[0].rate, DATA.loans[0].rate);
  assert.ok(r.loans[0].payment > 0);
  assert.strictEqual(r.admin, undefined);
});

test('selo: edição, corte e lixo são detectados', () => {
  const file = Security.seal(sample());
  assert.ok(Security.open(file).ok);
  const edited = JSON.parse(file);
  edited.data = edited.data.replace(/"money":[\d.]+/, '"money":999999999');
  assert.strictEqual(Security.open(JSON.stringify(edited)).reason, 'selo não confere');
  for (const bad of [file.slice(0, -20), 'abc', '', 'null', 'x'.repeat(Security.MAX_TEXT + 1)]) assert.ok(!Security.open(bad).ok);
});

test('salvamento alterado volta para a cópia de reserva', () => {
  store.clear();
  const s = sample();
  s.money = 111;
  assert.ok(Security.save(s));
  s.money = 222;
  assert.ok(Security.save(s));
  store.set(KEY, store.get(KEY).replace('222', '999'));
  const r = Security.load();
  assert.ok(r.recovered);
  assert.strictEqual(r.state.money, 111);
  assert.ok(store.has('meuPrimeiroMilhao.save.rejeitado'), 'o arquivo recusado deve ser preservado');
});

test('estado inválido na memória nunca sobrescreve um salvamento bom', () => {
  const before = store.get(KEY);
  const s = sample();
  s.money = NaN;
  assert.strictEqual(Security.save(s), false);
  assert.strictEqual(store.get(KEY), before);
});

test('salvamento da versão anterior é migrado e marcado como não verificado', () => {
  store.clear();
  const old = sample();
  delete old.integrity;
  store.set('meuPrimeiroMilhao.save', JSON.stringify(old));
  const r = Security.load();
  assert.ok(r.migrated);
  assert.strictEqual(r.state.integrity, 'unverified');
  assert.strictEqual(r.state.money, old.money);
  assert.ok(Security.save(r.state));
  assert.ok(!store.has('meuPrimeiroMilhao.save'));
});

test('transações com valores inválidos não mudam nada', () => {
  sample();
  const before = JSON.stringify(G());
  const loan = G().loans[0].id;
  for (const v of [NaN, Infinity, -Infinity, -5, 0, '1e999', 'abc', {}]) {
    for (const r of [Engine.deposit(v), Engine.withdraw(v), Engine.invest('tesouro', v), Engine.borrow('micro', v), Engine.redeem('tesouro', v)]) assert.strictEqual(r.ok, false);
  }
  for (const f of [2, -1, NaN, Infinity, 0]) assert.strictEqual(Engine.repay(loan, f).ok, false);
  assert.strictEqual(JSON.stringify(G()), before);
});

test('falha no meio de uma operação desfaz tudo', () => {
  sample();
  G().shifts = null; // força um erro depois que work() já começou
  const before = JSON.stringify(G());
  assert.strictEqual(Engine.work('panfleto').ok, false);
  assert.strictEqual(JSON.stringify(G()), before);
});

test('catálogo e motor não podem ser trocados em execução', () => {
  assert.throws(() => { 'use strict'; DATA.businesses[0].cost = 1; }, TypeError);
  assert.throws(() => { 'use strict'; DATA.jobs.push({}); }, TypeError);
  assert.throws(() => { 'use strict'; Engine.work = null; }, TypeError);
});

test('o extrato explica cada centavo do saldo e não repete eventos', () => {
  const random = Math.random;
  try {
    for (let seed = 1; seed <= 20; seed++) {
      let n = seed * 7919;
      Math.random = () => (n = (n * 16807) % 2147483647) / 2147483647;
      Engine.newGame();
      G().money = 30000;
      const start = 30000;
      Engine.buyBusiness('loja'); Engine.buyBusiness('barraca'); Engine.buyVehicle('moto'); Engine.borrow('pessoal', 5000);
      Engine.hire(G().businesses[0].id, Engine.candidates(G().businesses[0].id)[0].id);
      for (let day = 0; day < 200; day++) {
        Engine.tick();
        const sum = G().log.reduce((t, l) => t + l.value, 0);
        assert.ok(G().log.length < 250);
        assert.ok(Math.abs(G().money - start - sum) < 0.05, `semente ${seed} dia ${day}: saldo ${G().money - start} x extrato ${sum}`);
      }
      const events = G().log.filter(l => /quebrado|Multa|Grande encomenda/.test(l.text)).map(l => l.day + l.text);
      assert.strictEqual(new Set(events).size, events.length);
      assert.ok(G().log.every(l => !/quebrado|Multa|encomenda/.test(l.text) || l.value !== 0));
      assert.ok(Security.sanitize(G()).ok);
    }
  } finally { Math.random = random; }
});

console.log(`\n${total} testes passaram.`);
