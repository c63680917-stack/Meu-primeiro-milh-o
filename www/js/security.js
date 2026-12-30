'use strict';
/*
 * Proteção do progresso: validação rigorosa, selo de integridade e armazenamento com cópia de reserva.
 * Limite assumido: tudo aqui roda no aparelho do jogador. O selo detecta corrupção e edição casual,
 * mas quem estudar o código consegue recriá-lo. Proteção real contra isso exige um servidor.
 */
const Security = (() => {
  /* Congela o catálogo: preços, salários e prêmios não podem ser trocados com o jogo aberto. */
  const freeze = o => {
    Object.values(o).forEach(v => { if (v && typeof v === 'object' && !Object.isFrozen(v)) freeze(v); });
    return Object.freeze(o);
  };
  freeze(DATA);

  const MAX = 1e300; /* folga para partidas muito longas; acima disso só há lixo */
  const MAX_DAY = 1e7;
  const MAX_TEXT = 2000000;
  /* Não é uma senha nem dá acesso a nada: apenas diferencia o selo deste jogo. */
  const SEAL_SALT = 'meu-primeiro-milhao/progresso/v2';

  /* ---------- SHA-256 e HMAC (síncronos, para salvar até no fechamento da tela) ---------- */
  const primes = [];
  for (let n = 2; primes.length < 64; n++) if (primes.every(p => n % p)) primes.push(n);
  const frac = x => ((x - Math.floor(x)) * 4294967296) | 0;
  const H0 = primes.slice(0, 8).map(p => frac(Math.sqrt(p)));
  const K = primes.map(p => frac(Math.cbrt(p)));
  const rot = (x, n) => (x >>> n) | (x << (32 - n));

  function sha256Bytes(bytes) {
    const total = ((bytes.length + 72) >> 6) << 6;
    const data = new Uint8Array(total);
    data.set(bytes);
    data[bytes.length] = 0x80;
    const view = new DataView(data.buffer);
    view.setUint32(total - 8, Math.floor(bytes.length / 536870912));
    view.setUint32(total - 4, (bytes.length * 8) >>> 0);
    const h = H0.slice(), w = new Int32Array(64);
    for (let off = 0; off < total; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = view.getInt32(off + i * 4);
      for (let i = 16; i < 64; i++) {
        const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, k] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (k + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = ((rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        k = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      [a, b, c, d, e, f, g, k].forEach((v, i) => { h[i] = (h[i] + v) | 0; });
    }
    const out = new Uint8Array(32), ov = new DataView(out.buffer);
    h.forEach((v, i) => ov.setInt32(i * 4, v));
    return out;
  }
  const utf8 = s => new TextEncoder().encode(s);
  const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
  const sha256 = s => hex(sha256Bytes(utf8(s)));
  function hmac(key, message) {
    let k = utf8(key);
    if (k.length > 64) k = sha256Bytes(k);
    const msg = utf8(message), inner = new Uint8Array(64 + msg.length), outer = new Uint8Array(96);
    for (let i = 0; i < 64; i++) { inner[i] = (k[i] || 0) ^ 0x36; outer[i] = (k[i] || 0) ^ 0x5c; }
    inner.set(msg, 64);
    outer.set(sha256Bytes(inner), 64);
    return hex(sha256Bytes(outer));
  }

  /* ---------- Validação ---------- */
  class Invalid extends Error {}
  const need = (ok, field) => { if (!ok) throw new Invalid(field); };
  const object = (v, f) => { need(v !== null && typeof v === 'object' && !Array.isArray(v), f); return v; };
  const list = (v, max, f) => { need(Array.isArray(v) && v.length <= max, f); return v; };
  const num = (v, min, max, f) => { need(typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max, f); return v; };
  const int = (v, min, max, f) => { need(Number.isInteger(v), f); return num(v, min, max, f); };
  const oneOf = (v, options, f) => { need(options.includes(v), f); return v; };
  const text = (v, max, f) => { need(typeof v === 'string' && v.length <= max, f); return v.replace(/[\u0000-\u001f\u007f]/g, ' '); };
  const find = (catalog, id, f) => { const x = catalog.find(y => y.id === id); need(x, f); return x; };
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const ids = catalog => catalog.map(x => x.id);

  const opt = (v, fallback, check) => (v === undefined ? fallback : check(v));

  /* Monta um estado novo só com campos conhecidos. Qualquer valor impossível rejeita o arquivo. */
  function build(s) {
    object(s, 'raiz');
    need(s.version === DATA.version, 'versão');
    const day = int(s.day, 0, MAX_DAY, 'dia');
    const nextId = int(s.nextId, 1, Number.MAX_SAFE_INTEGER, 'nextId');
    const used = new Set();
    const newId = (v, f) => { int(v, 1, nextId - 1, f); need(!used.has(v), f + ' repetido'); used.add(v); return v; };

    const courses = list(s.courses, DATA.courses.length, 'cursos').map(c => oneOf(c, ids(DATA.courses), 'curso'));
    need(new Set(courses).size === courses.length, 'curso repetido');

    const shifts = {};
    Object.keys(object(s.shifts, 'turnos')).forEach(k => {
      find(DATA.jobs, k, 'emprego');
      shifts[k] = int(s.shifts[k], 0, 1e9, 'turnos');
    });

    const attrsOf = (a, f) => {
      const out = {};
      DATA.attrs.forEach(x => { out[x.id] = a === undefined ? 0 : int(object(a, f)[x.id], 0, 5, f); });
      return out;
    };
    const person = (p, f) => {
      object(p, f);
      const name = text(p.name, 40, f);
      const [first, ...rest] = name.split(' ');
      need(DATA.firstNames.includes(first) && DATA.lastNames.includes(rest.join(' ')), f + ' nome');
      return {
        id: newId(p.id, f), name, role: oneOf(p.role, ids(DATA.roles), f), skill: int(p.skill, 1, 5, f),
        morale: num(p.morale, 0, 100, f), wage: num(p.wage, 0.5, MAX, f),
        /* campos da 2.4: ausentes em salvamentos antigos, recebem um padrão fixo */
        trait: p.trait === undefined ? DATA.traits[p.id % DATA.traits.length].id : oneOf(p.trait, ids(DATA.traits), f),
        attrs: attrsOf(p.attrs, f), xp: opt(p.xp, 0, v => num(v, 0, 1e9, f)),
        grade: opt(p.grade, 0, v => int(v, 0, DATA.grades.length - 1, f)),
        post: opt(p.post, '', v => oneOf(v, ['', ...ids(DATA.posts)], f))
      };
    };

    const onePerPost = staff => {
      const posts = staff.map(p => p.post).filter(Boolean);
      need(new Set(posts).size === posts.length, 'cargo repetido');
      return staff;
    };
    const units = {};
    const businesses = list(s.businesses, DATA.businesses.length * DATA.maxUnits, 'empresas').map(b => {
      object(b, 'empresa');
      const t = find(DATA.businesses, b.type, 'tipo de empresa');
      units[t.id] = (units[t.id] || 0) + 1;
      need(units[t.id] <= DATA.maxUnits, 'limite de unidades');
      const level = int(b.level, 1, DATA.maxLevel, 'nível');
      const name = text(b.name, 80, 'nome da empresa');
      need(name === t.name || (name.startsWith(t.name + ' — Filial ') && /^\d{1,3}$/.test(name.slice(t.name.length + 10))), 'nome da empresa');
      let upgrades = 0;
      for (let l = 1; l < level; l++) upgrades += Math.round(t.cost * 0.45 * Math.pow(1.45, l - 1));
      return {
        id: newId(b.id, 'empresa'), type: t.id, name, level,
        staff: onePerPost(list(b.staff, 2 + Math.floor((level - 1) / 2), 'equipe').map(p => person(p, 'funcionário'))),
        auto: opt(b.auto, false, v => oneOf(v, [true, false], 'gestão')),
        price: opt(b.price, 'normal', v => oneOf(v, ids(DATA.prices), 'preço')),
        invested: num(b.invested, t.cost + upgrades - 2, Math.round(t.cost * Math.pow(1.18, DATA.maxUnits - 1)) + upgrades + 2, 'valor investido')
      };
    });

    const properties = list(s.properties, 5000, 'imóveis').map(p => {
      object(p, 'imóvel');
      const t = find(DATA.properties, p.type, 'tipo de imóvel');
      const paid = num(p.paid, t.cost, MAX, 'preço pago');
      return { id: newId(p.id, 'imóvel'), type: t.id, value: num(p.value, paid * 0.49, MAX, 'valor do imóvel'), paid, reforms: int(p.reforms, 0, 3, 'reformas'), vacant: int(p.vacant, 0, 30, 'vacância') };
    });

    const vehicles = list(s.vehicles, 5000, 'veículos').map(v => {
      object(v, 'veículo');
      const t = find(DATA.vehicles, v.type, 'tipo de veículo');
      need(v.paid === t.cost, 'preço do veículo');
      return { id: newId(v.id, 'veículo'), type: t.id, value: num(v.value, 0, t.cost, 'valor do veículo'), paid: t.cost };
    });

    /* juros e parcela vêm sempre do catálogo, nunca do arquivo */
    const loans = list(s.loans, 5, 'empréstimos').map(l => {
      object(l, 'empréstimo');
      const t = find(DATA.loans, l.type, 'tipo de empréstimo');
      const principal = num(l.principal, 100, t.max, 'valor emprestado');
      const payment = Math.round(principal * t.rate / (1 - Math.pow(1 + t.rate, -t.days)) * 100) / 100;
      return { id: newId(l.id, 'empréstimo'), type: t.id, principal, balance: num(l.balance, 0, principal * 1.01 + 1, 'saldo devedor'), rate: t.rate, payment };
    });

    const holdings = {}, market = {};
    Object.keys(object(s.holdings, 'carteira')).forEach(k => {
      find(DATA.assets, k, 'ativo');
      const h = object(s.holdings[k], 'posição');
      holdings[k] = { qty: num(h.qty, 0, MAX, 'quantidade'), cost: num(h.cost, -0.01, MAX, 'custo') };
    });
    object(s.market, 'mercado');
    DATA.assets.forEach(a => {
      if (!has(s.market, a.id)) { market[a.id] = { price: a.price, hist: [a.price] }; return; }
      const m = object(s.market[a.id], 'cotação');
      const hist = list(m.hist, 60, 'histórico de cotação').map(v => num(v, 0, MAX, 'cotação'));
      need(hist.length, 'histórico de cotação');
      market[a.id] = { price: num(m.price, 0.01, MAX, 'cotação'), hist };
    });

    const achievements = {};
    Object.keys(object(s.achievements, 'conquistas')).forEach(k => {
      find(DATA.achievements, k, 'conquista');
      achievements[k] = int(s.achievements[k], 0, day, 'data da conquista');
    });

    const candidates = {};
    Object.keys(object(s.candidates, 'candidatos')).forEach(k => {
      if (!businesses.some(b => String(b.id) === k)) return;
      candidates[k] = list(s.candidates[k], 3, 'candidatos').map(p => person(p, 'candidato'));
    });

    const events = list(s.events, 200, 'eventos').map(e => {
      object(e, 'evento');
      const label = oneOf(e.label, Object.keys(DATA.effects), 'evento');
      /* vale o multiplicador do catálogo ou o mesmo reduzido à metade por um gerente */
      need(DATA.effects[label].mults.some(m => Math.abs(m - e.mult) < 1e-9 || Math.abs(1 - (1 - m) / 2 - e.mult) < 1e-9), 'multiplicador');
      return { target: e.target === null ? null : int(e.target, 1, nextId - 1, 'alvo'), mult: e.mult, days: int(e.days, 1, 30, 'duração'), label };
    });

    const keys = Object.keys(DATA.situations);
    const ref = (v, f) => int(v, 0, nextId - 1, f);
    const pending = opt(s.pending, [], v => list(v, 3, 'decisões').map(p => ({
      id: newId(object(p, 'decisão').id, 'decisão'), key: oneOf(p.key, keys, 'decisão'), day: int(p.day, 0, day, 'data'),
      biz: ref(p.biz, 'decisão'), ref: ref(p.ref, 'decisão'), scale: num(p.scale, 0, MAX, 'valor')
    })));
    const later = opt(s.later, [], v => list(v, 40, 'consequências').map(p => {
      const key = oneOf(object(p, 'consequência').key, keys, 'consequência');
      const option = oneOf(p.option, DATA.situations[key].options.filter(o => o.later).map(o => o.id), 'consequência');
      return { day: int(p.day, day + 1, day + 60, 'prazo'), key, option, biz: ref(p.biz, 'consequência'), scale: num(p.scale, 0, MAX, 'valor'), roll: num(p.roll, 0, 1, 'sorte'), shield: oneOf(p.shield, [0.5, 1], 'proteção') };
    }));
    const rivals = opt(s.rivals, [], v => list(v, 3, 'concorrentes').map(r => ({
      id: newId(object(r, 'concorrente').id, 'concorrente'), type: find(DATA.businesses, r.type, 'concorrente').id,
      name: int(r.name, 0, DATA.rivalNames.length - 1, 'concorrente'), power: num(r.power, 0, 0.3, 'força'),
      units: int(r.units, 1, 3, 'unidades'), day: int(r.day, 0, day, 'data'), cool: int(r.cool, 0, day + 30, 'prazo')
    })));
    const totals = (o, f) => {
      const out = {};
      Object.keys(object(o, f)).forEach(k => { need(has(DATA.ledger, k), f); out[k] = num(o[k], 0, MAX, f); });
      return out;
    };
    const months = opt(s.months, [], v => list(v, 24, 'resumo').map(m => ({
      n: int(object(m, 'resumo').n, 1, MAX_DAY, 'mês'), from: int(m.from, 1, day + 1, 'mês'), open: num(m.open, -MAX, MAX, 'saldo inicial'),
      in: totals(m.in, 'entradas'), out: totals(m.out, 'saídas'),
      opIn: num(m.opIn, -0.01, MAX, 'receita'), opOut: num(m.opOut, -0.01, MAX, 'despesa'), interest: num(m.interest, 0, MAX, 'juros')
    })));
    const recent = opt(s.recent, [], v => list(v, 6, 'recentes').map(k => oneOf(k, keys, 'recentes')));

    const amounts = (o, f) => ({ income: num(object(o, f).income, -0.01, MAX, f), expense: num(o.expense, -0.01, MAX, f) });
    const log = list(s.log, 250, 'extrato').map(l => ({
      day: int(object(l, 'extrato').day, 0, day, 'data'), text: text(l.text, 300, 'descrição'),
      kind: oneOf(l.kind, ['info', 'gain', 'loss', 'gold'], 'tipo'), value: num(l.value, -MAX, MAX, 'valor')
    }));
    const history = list(s.history, 720, 'histórico').map(h => ({
      day: int(object(h, 'histórico').day, 0, day, 'data'), worth: num(h.worth, -MAX, MAX, 'patrimônio'), ...amounts(h, 'histórico')
    }));

    const st = object(s.stats, 'estatísticas');
    const stats = {};
    ['shifts', 'hired', 'fired', 'events'].forEach(k => { stats[k] = int(st[k], 0, 1e9, k); });
    ['earned', 'spent', 'peak'].forEach(k => { stats[k] = num(st[k], -0.01, MAX, k); });
    stats.promoted = opt(st.promoted, 0, v => int(v, 0, 1e9, 'promoções'));
    stats.decisions = opt(st.decisions, 0, v => int(v, 0, 1e9, 'decisões'));
    need(stats.shifts === Object.values(shifts).reduce((a, b) => a + b, 0), 'total de turnos');
    need(stats.hired >= stats.fired + businesses.reduce((n, b) => n + b.staff.length, 0), 'total de contratações');

    return {
      version: DATA.version, integrity: s.integrity === 'unverified' ? 'unverified' : 'ok',
      money: num(s.money, -MAX, MAX, 'saldo'), savings: num(s.savings, 0, MAX, 'poupança'), day,
      speed: oneOf(s.speed, [0, 1, 2, 5], 'velocidade'), nextId,
      xp: int(s.xp, 0, 1e12, 'experiência'), energy: num(s.energy, 0, 100, 'energia'), courses, shifts,
      businesses, properties, vehicles, loans, holdings, market, achievements, log, history, pending, later, rivals, recent, months,
      today: amounts(s.today, 'dia atual'), candidates, events, negativeDays: int(s.negativeDays, 0, MAX_DAY, 'dias negativos'), stats
    };
  }

  function sanitize(raw) {
    try { return { ok: true, state: build(raw) }; }
    catch (e) { return { ok: false, reason: e instanceof Invalid ? e.message : 'formato' }; }
  }

  /* ---------- Envelope selado ---------- */
  function seal(state) {
    const data = JSON.stringify(state);
    return JSON.stringify({ app: 'meu-primeiro-milhao', format: 2, data, seal: hmac(SEAL_SALT, data) });
  }

  /* legacy = salvamento antigo, sem selo: é validado, mas fica marcado como não verificado */
  function open(raw) {
    if (typeof raw !== 'string' || !raw.length || raw.length > MAX_TEXT) return { ok: false, reason: 'tamanho' };
    let file;
    try { file = JSON.parse(raw); } catch (e) { return { ok: false, reason: 'arquivo corrompido' }; }
    if (!file || typeof file !== 'object') return { ok: false, reason: 'formato' };
    if (file.format === undefined) {
      const r = sanitize(file);
      if (r.ok) r.state.integrity = 'unverified';
      return { ...r, legacy: true };
    }
    if (file.format !== 2 || typeof file.data !== 'string' || file.seal !== hmac(SEAL_SALT, file.data)) return { ok: false, reason: 'selo não confere' };
    let data;
    try { data = JSON.parse(file.data); } catch (e) { return { ok: false, reason: 'arquivo corrompido' }; }
    return sanitize(data);
  }

  /* ---------- Armazenamento: principal, reserva e quarentena ---------- */
  const LEGACY = 'meuPrimeiroMilhao.save';
  const KEY = LEGACY + '.v2', BACKUP = LEGACY + '.reserva', REJECTED = LEGACY + '.rejeitado', ORIGINAL = LEGACY + '.v23';
  let lastWritten = null;

  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };

  /* Antes da primeira gravação da 2.4, guarda uma cópia intacta do salvamento da versão anterior. */
  function keepOriginal(raw) {
    try {
      if (get(ORIGINAL) === null && JSON.parse(JSON.parse(raw).data).pending === undefined) localStorage.setItem(ORIGINAL, raw);
    } catch (e) { /* sem espaço: a migração segue sem a cópia */ }
  }

  function load() {
    const main = get(KEY), backup = get(BACKUP);
    if (main !== null) {
      const r = open(main);
      if (r.ok && !r.legacy) { keepOriginal(main); lastWritten = main; return { state: r.state }; }
      try { localStorage.setItem(REJECTED, main); } catch (e) { /* sem espaço: segue sem a cópia */ }
    }
    if (backup !== null) {
      const r = open(backup);
      if (r.ok && !r.legacy) return { state: r.state, recovered: true };
    }
    if (main !== null || backup !== null) return { rejected: true };
    const old = get(LEGACY);
    if (old === null) return {};
    const r = open(old);
    return r.ok ? { state: r.state, migrated: true } : { rejected: true, keep: old };
  }

  /* Nunca grava um estado inválido por cima de um salvamento bom. */
  function save(state) {
    const r = sanitize(state);
    if (!r.ok) return false;
    const next = seal(r.state);
    try {
      const current = get(KEY);
      if (current !== null && (current === lastWritten || open(current).ok)) localStorage.setItem(BACKUP, current);
      localStorage.setItem(KEY, next);
      lastWritten = next;
      const old = get(LEGACY);
      if (old !== null) {
        if (!open(old).ok) localStorage.setItem(REJECTED, old);
        localStorage.removeItem(LEGACY);
      }
      return true;
    } catch (e) { return false; }
  }

  function clearBackup() {
    try { localStorage.removeItem(BACKUP); localStorage.removeItem(KEY); } catch (e) { /* armazenamento bloqueado */ }
    lastWritten = null;
  }

  return Object.freeze({ sha256, hmac, sanitize, seal, open, load, save, clearBackup, KEY, MAX_TEXT, MAX });
})();
