'use strict';
/* Interface: telas, gráficos, eventos, salvamento e relógio. */
(() => {
  const E = Engine;
  const { icon, avatar, scene } = Art;
  const $ = s => document.querySelector(s);
  let G, stale = false, view = 'home', shown = '', elapsed = 0, lastTime = Date.now(), lastSaved = null, storageOk = true;
  const ui = { openStaff: 0, hireFor: 0, filter: 'all', range: 90, work: 'jobs', business: 'mine', wealth: 'property', more: 'hub' };
  const TABS = [['home', 'home', 'Início'], ['work', 'briefcase', 'Trabalho'], ['business', 'store', 'Negócios'], ['wealth', 'vault', 'Patrimônio'], ['more', 'tools', 'Mais']];

  /* ---------- Formatação ---------- */
  const full = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  function short(v) {
    const a = Math.abs(v);
    if (a < 1e5) return full.format(v);
    const [d, s] = a >= 1e12 ? [1e12, ' tri'] : a >= 1e9 ? [1e9, ' bi'] : a >= 1e6 ? [1e6, ' mi'] : [1e3, ' mil'];
    return (v < 0 ? '-' : '') + 'R$ ' + (a / d).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + s;
  }
  const color = v => (v > 0.004 ? 'green' : v < -0.004 ? 'red' : '');
  const signed = v => `<span class="${color(v)}">${v > 0.004 ? '+' : ''}${short(v)}</span>`;
  const dateText = day => new Date(Date.UTC(2027, 0, 1 + day)).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const stars = n => `<span class="stars" role="img" aria-label="${n} de 5">${[1, 2, 3, 4, 5].map(i => icon(i <= n ? 'star' : 'starOff')).join('')}</span>`;
  /* Textos de salvamentos antigos podem conter emojis: são retirados na exibição. */
  const clean = t => String(t).replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
  const row = (k, v) => `<div class="row"><span>${k}</span><span>${v}</span></div>`;
  const kpi = (ic, label, value, cls = '') => `<div class="card kpi">${icon(ic)}<div><small>${label}</small><strong class="${cls}">${value}</strong></div></div>`;
  const btn = (act, label, args = '', cls = '', off = false) => `<button type="button" class="btn ${cls}" data-act="${act}" data-args="${args}"${off ? ' disabled' : ''}>${label}</button>`;
  const buyBtn = (act, args, label, price) => btn(act, `${label} · ${short(price)}`, args, 'buy', G.money < price);
  const head = (art, title, sub, tone = 0) => `<div class="head"><span class="art t${tone}">${art.startsWith('<') ? art : icon(art)}</span><div><h3>${title}</h3><div class="sub">${sub}</div></div></div>`;
  /* SVG em vez de style="": permite uma Content Security Policy sem 'unsafe-inline'. */
  const bar = (p, cls = '') => `<div class="bar ${cls}"><svg aria-hidden="true"><rect height="100%" width="${Math.max(0, Math.min(100, Number(p) || 0))}%"/></svg></div>`;
  const hero = (name, title) => `<div class="hero">${scene(name)}<h1>${title}</h1></div>`;
  const section = (ic, t) => `<h2>${icon(ic)}${t}</h2>`;
  const note = t => `<p class="note">${t}</p>`;
  const empty = t => `<div class="card sub">${t}</div>`;
  const segments = (area, list) => `<div class="segments">${list.map(([id, label]) => `<button type="button" class="${ui[area] === id ? 'on' : ''}" data-act="sub" data-args="${area},${id}">${label}</button>`).join('')}</div>`;

  /* ---------- Gráficos em SVG ---------- */
  function chart(series, label) {
    const all = series.flatMap(s => s.values);
    if (series[0].values.length < 2) return empty('O gráfico aparece depois de alguns dias de jogo.');
    let min = Math.min(0, ...all), max = Math.max(...all);
    if (max - min < 1) max = min + 1;
    const W = 600, H = 260, L = 6, R = 6, T = 28, B = 8;
    const x = (i, n) => L + (i / (n - 1)) * (W - L - R);
    const y = v => T + (1 - (v - min) / (max - min)) * (H - T - B);
    const grid = [0, 0.5, 1].map(p => {
      const v = min + (max - min) * p;
      return `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#d9cdf0" stroke-width="2"/><text x="${L}" y="${y(v) - 4}">${short(v)}</text>`;
    }).join('');
    const lines = series.map(s => `<polyline fill="none" stroke="${s.color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" points="${s.values.map((v, i) => `${x(i, s.values.length).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>`).join('');
    const legend = series.map(s => `<span><i class="k-${s.key}"></i>${s.name}</span>`).join('');
    return `<div class="card"><h3>${label}</h3><svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}">${grid}${lines}</svg><div class="legend">${legend}</div></div>`;
  }
  function spark(values) {
    const min = Math.min(...values), span = Math.max(...values) - min || 1, n = Math.max(1, values.length - 1);
    const points = values.map((v, i) => `${(i / n) * 200},${40 - ((v - min) / span) * 36}`).join(' ');
    const c = values[values.length - 1] >= values[0] ? '#1c9c55' : '#d63a55';
    return `<svg class="spark" viewBox="0 0 200 44" preserveAspectRatio="none"><polyline fill="none" stroke="${c}" stroke-width="3" vector-effect="non-scaling-stroke" points="${points}"/></svg>`;
  }
  const logList = items => (items.length ? `<ul class="list">${items.map(l => `<li>${icon(l.kind === 'gain' ? 'cash' : l.kind === 'loss' ? 'receipt' : l.kind === 'gold' ? 'trophy' : 'calendar')}<div>${esc(clean(l.text))}<div class="sub">${dateText(l.day)}</div></div><span>${l.value ? signed(l.value) : ''}</span></li>`).join('')}</ul>` : '<p class="sub">Nada por aqui ainda.</p>');
  const chartColors = { worth: '#e89a12', income: '#1c9c55', expense: '#d63a55', profit: '#2470d8' };

  /* Saldo no início + entradas - saídas = saldo no fim, mês a mês */
  function monthSummary() {
    const card = (m, current) => {
      const total = side => Object.values(side).reduce((a, b) => a + b, 0);
      const lines = (side, sign) => Object.keys(DATA.ledger).filter(k => side[k]).map(k => row(DATA.ledger[k], signed(sign * side[k]))).join('');
      const start = (m.n - 1) * 30 + 1, result = m.opIn - m.opOut;
      return `<div class="card month"><h3>Mês ${m.n} · dias ${start} a ${m.n * 30}</h3>`
        + (m.from > start ? `<div class="sub">Registrado a partir do dia ${m.from}.</div>` : '')
        + row('Saldo no início', short(m.open)) + lines(m.in, 1) + lines(m.out, -1)
        + row(current ? '<b>Saldo agora</b>' : '<b>Saldo no fim</b>', short(m.open + total(m.in) - total(m.out)))
        + row('Resultado do mês (receitas - despesas)', signed(result))
        + (m.interest ? row('Juros que entraram na poupança', signed(m.interest)) : '') + '</div>';
    };
    const last = G.months.slice(-2).reverse();
    return last.length ? last.map((m, i) => card(m, !i)).join('') + note('O resultado usa os mesmos números das Estatísticas: compras, vendas, depósitos e empréstimos não contam como receita ou despesa.')
      : empty('O resumo aparece na primeira movimentação.');
  }

  /* ---------- Seções reaproveitadas pelas cinco áreas ---------- */
  const views = {
    home() {
      const f = E.flows(), worth = E.netWorth(), parts = E.assetsBreakdown();
      const goal = [1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12].find(g => worth < g) || worth;
      const pct = Math.max(0, Math.min(100, (worth / goal) * 100));
      const names = { caixa: 'Dinheiro', poupanca: 'Poupança', empresas: 'Empresas', imoveis: 'Imóveis', veiculos: 'Veículos', investimentos: 'Investimentos', dividas: 'Dívidas' };
      let tip = null;
      if (!G.stats.shifts) tip = ['Faça seu primeiro turno e junte seus primeiros reais.', 'Trabalhar', 'work,jobs'];
      else if (!G.businesses.length) tip = [`Junte ${short(E.businessPrice('barraca'))} e abra uma <b>Barraca de doces</b>.`, 'Ver negócios', 'business,shop'];
      else if (G.businesses.some(b => !b.staff.length)) tip = ['Há empresa sem equipe. Contrate para lucrar mais.', 'Contratar', 'business,staff'];
      return hero('home', 'Meu Império')
        + (tip ? `<div class="card gold tip">${icon('bulb')}<p>${tip[0]}</p>${btn('go', tip[1], tip[2], 'primary')}</div>` : '')
        + (G.pending.length ? `<div class="card gold tip">${icon('warn')}<p><b>${G.pending.length} decisão(ões)</b> esperando sua resposta.</p>${btn('go', 'Decidir', 'business,market', 'primary')}</div>` : '')
        + `<div class="card balance">${icon('moneybag')}<small>Saldo disponível</small><span class="big ${G.money < 0 ? 'neg' : ''}">${short(G.money)}</span><div class="worth"><span>Patrimônio</span><span>${short(worth)}</span></div></div>`
        + `<div class="card gold goal"><div class="row"><span>${icon('trophy')}Meta: ${goal === 1e6 ? 'R$ 1 milhão' : short(goal)}</span><span>${pct.toFixed(pct < 1 ? 3 : 1).replace('.', ',')}%</span></div>${bar(pct, 'gold')}<div class="sub">${worth < goal ? 'Faltam ' + short(goal - worth) : 'Meta alcançada'}</div></div>`
        + section('chart', 'Resumo diário') + `<div class="kpis">${kpi('cash', 'Renda', short(f.income), 'green')}${kpi('receipt', 'Despesas', short(f.expense), f.expense ? 'red' : '')}${kpi('stack', 'Lucro líquido', short(f.profit), color(f.profit))}${kpi('card', 'Dívidas', short(E.debt()), E.debt() ? 'red' : '')}</div>`
        + (G.events.length ? section('warn', 'Efeitos ativos') + `<div class="card">${G.events.map(e => { const cost = DATA.effects[e.label].on === 'cost'; return row(esc(e.label), `<span class="${(e.mult > 1) !== cost ? 'green' : 'red'}">${cost ? 'custos ' : ''}${percent(e.mult)} · ${e.days} dias</span>`); }).join('')}</div>` : '')
        + section('chart', 'Evolução') + chart([{ name: 'Patrimônio', key: 'worth', color: chartColors.worth, values: G.history.slice(-90).map(h => h.worth) }], 'Patrimônio (90 dias)')
        + section('vault', 'Composição') + `<div class="card">${Object.keys(parts).map(k => row(names[k], signed(parts[k] || 0))).join('')}${row('<b>Patrimônio total</b>', short(worth))}</div>`
        + section('receipt', 'Últimas movimentações') + `<div class="card">${logList(G.log.slice(0, 6))}</div>`;
    },

    jobs() {
      return note('Cada turno paga na hora e gasta energia. A energia volta com o passar dos dias.') + '<div class="grid">'
        + DATA.jobs.map((j, i) => {
          const lock = E.jobLock(j), r = E.rank(j.id);
          return `<div class="card ${lock ? 'locked' : ''}" data-tour="job-${j.id}">${head(j.icon, j.name, r.name, i % 4)}${row('Salário por turno', `<span class="green">${short(E.jobPay(j))}</span>`)}${row('Energia / XP', j.energy + ' / +' + j.xp)}<div class="actions">${btn('work', lock ? icon('lock') + lock : G.energy < j.energy ? 'Sem energia' : 'Trabalhar', j.id, 'primary', !!lock || G.energy < j.energy)}</div></div>`;
        }).join('') + '</div>';
    },

    career() {
      return section('star', 'Evolução profissional') + '<div class="card">'
        + DATA.ranks.map(r => row(r.name, `${r.shifts} turnos · salário x${String(r.mult).replace('.', ',')}`)).join('') + '</div><div class="gap"></div><div class="grid">'
        + DATA.jobs.map((j, i) => {
          const r = E.rank(j.id);
          return `<div class="card">${head(j.icon, j.name, r.name, i % 4)}${bar(r.next ? ((r.done - r.shifts) / (r.next.shifts - r.shifts)) * 100 : 100, 'gold')}<div class="sub">${r.next ? `${r.done}/${r.next.shifts} turnos para ${r.next.name}` : `${r.done} turnos · nível máximo`}</div></div>`;
        }).join('') + '</div>' + section('cap', 'Cursos') + '<div class="grid">'
        + DATA.courses.map(c => `<div class="card">${head('cap', c.name, c.desc, 2)}${row('XP', '+' + c.xp)}<div class="actions">${G.courses.includes(c.id) ? btn('study', icon('check') + 'Concluído', c.id, '', true) : c.requires && !G.courses.includes(c.requires) ? btn('study', icon('lock') + 'Requer ' + DATA.courses.find(x => x.id === c.requires).name, c.id, '', true) : buyBtn('study', c.id, 'Matricular', c.cost)}</div></div>`).join('') + '</div>';
    },

    mine() {
      const owned = G.businesses.map((b, i) => {
        const t = DATA.businesses.find(x => x.id === b.type), r = E.report(b), max = b.level >= DATA.maxLevel;
        return `<div class="card">${head(t.icon, esc(b.name), `Nível ${b.level}/${DATA.maxLevel} · equipe ${b.staff.length}/${E.slots(b)}`, i % 4)}${bar((b.level / DATA.maxLevel) * 100, 'gold')}`
          + row('Receita/dia', `<span class="green">${short(r.revenue)}</span>`) + row('Custos fixos', `<span class="red">${short(r.fixed)}</span>`)
          + row('Salários', `<span class="red">${short(r.wages)}</span>`) + row('<b>Lucro/dia</b>', signed(r.profit))
          + row('Produtividade', Math.round(r.productivity * 100) + '%' + (r.network ? ` · rede +${Math.round(r.network * 100)}%` : ''))
          + `<div class="actions">${max ? btn('upgradeBusiness', 'Nível máximo', b.id, '', true) : buyBtn('upgradeBusiness', b.id, 'Melhorar', E.upgradeCost(b))}${btn('manage', icon('people') + 'Equipe', b.id, 'blue')}${btn('sellBusiness', 'Vender · ' + short(E.businessValue(b)), b.id, 'danger')}</div></div>`;
      }).join('');
      return note('Filiais do mesmo tipo formam uma rede: +3% de receita por unidade extra.')
        + (owned ? `<div class="grid">${owned}</div>` : `<div class="card">${head('store', 'Nenhuma empresa ainda', 'Abra seu primeiro negócio')}<div class="actions">${btn('go', 'Ver negócios à venda', 'business,shop', 'primary')}</div></div>`);
    },

    shop() {
      return note('Cada negócio gera dinheiro a cada dia.') + '<div class="grid">' + DATA.businesses.map((t, i) => {
        const n = E.unitsOf(t.id), price = E.businessPrice(t.id), base = t.cost / t.payback;
        const lock = E.businessLock(t.id);
        const needs = t.advanced ? `<div class="sub">Avançada: ${t.courses.map(c => DATA.courses.find(x => x.id === c).name).join(' e ')}; ${DATA.businesses.find(x => x.id === t.after[0]).name} nível ${t.after[1]}; ${t.managers} gerente(s). Sem gerente próprio rende 15% menos.</div>` : '';
        return `<div class="card ${lock ? 'locked' : ''}" data-tour="biz-${t.id}">${head(t.icon, t.name, n ? `Você tem ${n} unidade(s)` : 'Ainda não possui', i % 4)}${row('Lucro inicial sem equipe', short(base / 0.43 * 0.2) + '/dia')}${row('Com 2 funcionários medianos', '≈\u00a0' + short(base) + '/dia')}${needs}<div class="actions">${lock ? btn('buyBusiness', icon('lock') + lock, t.id, '', true) : n >= DATA.maxUnits ? btn('buyBusiness', 'Limite atingido', t.id, '', true) : buyBtn('buyBusiness', t.id, n ? 'Abrir filial' : 'Comprar', price)}</div></div>`;
      }).join('') + '</div>';
    },

    staff() {
      const intro = note('Habilidade, moral, áreas e personalidade definem a produtividade. Demissão custa 10 diárias; admissão, 3.');
      if (!G.businesses.length) return intro + empty('Compre uma empresa para poder contratar.');
      const b = G.businesses.find(x => x.id === ui.hireFor) || G.businesses[0];
      ui.hireFor = b.id;
      const type = DATA.businesses.find(x => x.id === b.type);
      const role = id => DATA.roles.find(r => r.id === id);
      const trait = id => DATA.traits.find(x => x.id === id);
      const attrName = id => DATA.attrs.find(a => a.id === id).name;
      const pips = n => `<span class="pips" role="img" aria-label="${n} de 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
      const attrs = p => `<div class="attrs">${DATA.attrs.map(a => `<div class="${a.id === type.focus ? 'focus' : ''}"><span>${a.name}</span>${pips(p.attrs[a.id])}</div>`).join('')}</div>`;
      const manager = b.staff.find(s => s.post === 'gerente');
      const options = G.businesses.map(x => `<option value="${x.id}"${x.id === b.id ? ' selected' : ''}>${esc(x.name)} (${x.staff.length}/${E.slots(x)})</option>`).join('');
      const career = s => {
        const key = b.id + ',' + s.id, next = DATA.grades[s.grade + 1], lock = E.promotionLock(s), post = DATA.posts.find(p => p.id === s.post);
        return `<div class="career">`
          + `<h4>Promoção</h4>` + (next ? bar((s.xp / next.days) * 100, 'gold') + `<div class="sub">${Math.floor(s.xp)} de ${next.days} dias para ${next.name}. Salário +12%.</div>` : '<div class="sub">Nível máximo de carreira.</div>')
          + (next ? `<div class="actions">${btn('promote', lock || 'Promover a ' + next.name, key, 'primary', !!lock)}</div>` : '')
          + `<h4>Cargo especial</h4>` + (post
            ? `<div class="sub">${post.name}: ${post.desc}.</div><div class="actions">${btn('demote', 'Deixar o cargo', key, 'danger')}</div>`
            : DATA.posts.map(p => { const why = E.postLock(b, s, p.id); return `<div class="option"><div><b>${p.name}</b><div class="sub">${p.desc}. Salário +${Math.round((p.raise - 1) * 100)}%.</div></div>${btn('appoint', why || 'Nomear', key + ',' + p.id, 'blue', !!why)}</div>`; }).join(''))
          + `<h4>Treinamentos</h4><div class="sub">O salário sobe 5% por treino. Só <b>${attrName(type.focus)}</b> aumenta a produção nesta empresa; as outras áreas servem para os cargos especiais.</div><div class="trainings">`
          + DATA.attrs.map(a => btn('coach', s.attrs[a.id] >= 5 ? `${a.name}<small>máximo</small>` : `${a.name} ${s.attrs[a.id]}→${s.attrs[a.id] + 1}<small>${short(E.coachCost(b, s, a.id))}</small>`, key + ',' + a.id, 'buy', s.attrs[a.id] >= 5 || G.money < E.coachCost(b, s, a.id))).join('')
          + '</div></div>';
      };
      const team = b.staff.map(s => {
        const key = b.id + ',' + s.id, open = ui.openStaff === s.id, post = DATA.posts.find(p => p.id === s.post);
        return `<div class="card person">${head(avatar(s.name), esc(s.name), `${role(s.role).name} · ${DATA.grades[s.grade].name}`, 2)}`
          + `<div class="tags">${post ? `<span class="tag boss">${post.name}</span>` : ''}<span class="tag">${trait(s.trait).name}</span></div><div class="sub">${trait(s.trait).desc}.</div>`
          + row('Habilidade', stars(s.skill)) + attrs(s) + row('Moral', Math.round(s.morale) + '%') + bar(s.morale) + row('Salário/dia', short(s.wage))
          + `<div class="actions">${s.skill < 5 ? buyBtn('train', key, 'Treinar', E.trainCost(s, b)) : ''}${btn('raise', 'Aumento 10%', key, 'blue', s.morale >= 99.5)}${btn('fire', 'Demitir · ' + short(s.wage * 10), key, 'danger', G.money < s.wage * 10)}</div>`
          + `<div class="actions">${btn('career', icon('star') + (open ? 'Fechar carreira' : 'Carreira e treinos'), s.id)}</div>${open ? career(s) : ''}</div>`;
      }).join('');
      const pool = E.candidates(b.id).map(c => `<div class="card">${head(avatar(c.name), esc(c.name), role(c.role).name + ': ' + role(c.role).desc)}<div class="tags"><span class="tag">${trait(c.trait).name}</span></div><div class="sub">${trait(c.trait).desc}.</div>${row('Habilidade', stars(c.skill))}${row('Destaque', Object.keys(c.attrs).filter(k => c.attrs[k]).map(k => attrName(k) + ' ' + c.attrs[k]).join(', ') || 'nenhum')}${row('Salário/dia', short(c.wage))}<div class="actions">${btn('hire', b.staff.length >= E.slots(b) ? 'Sem vagas' : 'Contratar · ' + short(E.hireFee(c)), b.id + ',' + c.id, 'primary', b.staff.length >= E.slots(b) || G.money < E.hireFee(c))}</div></div>`).join('');
      const total = G.businesses.reduce((n, x) => n + x.staff.length, 0);
      const wages = G.businesses.reduce((n, x) => n + x.staff.reduce((t, s) => t + s.wage, 0), 0);
      return intro + `<div class="kpis">${kpi('people', 'Funcionários', total)}${kpi('receipt', 'Folha diária', short(wages), wages ? 'red' : '')}</div>`
        + section('store', 'Empresa') + `<select data-change="hireFor" aria-label="Empresa">${options}</select>`
        + note(`Área que mais pesa aqui: <b>${attrName(type.focus)}</b>.`)
        + (manager ? `<div class="card gold">${head(avatar(manager.name), 'Gerência: ' + esc(manager.name), b.auto ? 'Contrata quando há vaga e resolve as decisões desta empresa' : 'Gestão automática desligada', 3)}<div class="actions">${btn('setAuto', b.auto ? 'Desligar gestão automática' : 'Ligar gestão automática', b.id, b.auto ? '' : 'primary')}</div></div>` : '')
        + section('people', `Equipe (${b.staff.length}/${E.slots(b)})`) + (team ? `<div class="grid">${team}</div>` : empty('Ninguém contratado nesta empresa.'))
        + section('flyer', 'Candidatos') + `<div class="grid">${pool}</div><div class="actions">${btn('refreshCandidates', 'Anunciar nova vaga', b.id, 'blue')}</div>`;
    },

    property() {
      const owned = G.properties.map((p, i) => {
        const t = DATA.properties.find(x => x.id === p.type), f = E.propertyFlow(p);
        return `<div class="card">${head(t.icon, t.name, p.vacant ? `Vago por ${p.vacant} dias` : t.rent ? 'Alugado' : 'Aguardando valorização', i % 4)}${row('Valor atual', short(p.value))}${row('Valorização', signed(p.value - p.paid))}${row('Aluguel/dia', `<span class="green">${short(f.rent)}</span>`)}${row('Impostos/dia', `<span class="red">${short(f.tax)}</span>`)}<div class="actions">${p.reforms < 3 ? buyBtn('reformProperty', p.id, `Reformar (${p.reforms}/3)`, E.reformCost(p)) : ''}${btn('sellProperty', 'Vender · ' + short(p.value * 0.96), p.id, 'danger')}</div></div>`;
      }).join('');
      return note('Aluguel diário e valorização mensal. A venda tem 4% de corretagem.')
        + section('house', `Meus imóveis (${G.properties.length})`) + (owned ? `<div class="grid">${owned}</div>` : empty('Nenhum imóvel ainda.'))
        + section('apartment', 'À venda') + '<div class="grid">' + DATA.properties.map((t, i) => {
          const price = E.propertyPrice(t.id);
          return `<div class="card">${head(t.icon, t.name, t.rent ? 'Gera aluguel' : 'Sem aluguel, valoriza mais', i % 4)}${row('Aluguel/dia', short(price * t.rent * 0.97))}${row('Valorização média/mês', (t.drift * 100).toLocaleString('pt-BR') + '%')}<div class="actions">${buyBtn('buyProperty', t.id, 'Comprar', price)}</div></div>`;
        }).join('') + '</div>';
    },

    vehicle() {
      const owned = G.vehicles.map((v, i) => {
        const t = DATA.vehicles.find(x => x.id === v.type);
        return `<div class="card">${head(t.icon, t.name, t.type, i % 4)}${row('Valor de mercado', short(v.value))}${row('Manutenção/dia', `<span class="red">${short(t.upkeep)}</span>`)}<div class="actions">${btn('sellVehicle', 'Vender · ' + short(v.value * 0.95), v.id, 'danger')}</div></div>`;
      }).join('');
      return note(`Carros liberam o emprego de motorista. A frota aumenta a receita das empresas (atual: +${(E.vehicleBonus() * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%, máximo 12%).`)
        + section('hatch', `Garagem (${G.vehicles.length})`) + (owned ? `<div class="grid">${owned}</div>` : empty('Sua garagem está vazia.'))
        + section('dealer', 'Loja de veículos') + '<div class="grid">' + DATA.vehicles.map((t, i) => `<div class="card">${head(t.icon, t.name, t.type, i % 4)}${row('Manutenção/dia', short(t.upkeep))}${row('Desvaloriza/mês', (t.dep * 100).toLocaleString('pt-BR') + '%')}${row('Bônus nas empresas', '+' + (t.bonus * 100).toLocaleString('pt-BR') + '%')}<div class="actions">${buyBtn('buyVehicle', t.id, 'Comprar', t.cost)}</div></div>`).join('') + '</div>';
    },

    invest() {
      const kinds = { fixa: ['shield', 'Renda fixa'], fii: ['fund', 'Fundos imobiliários'], acao: ['chart', 'Ações'] };
      let total = 0, cost = 0;
      DATA.assets.forEach(a => { total += E.assetValue(a.id); cost += G.holdings[a.id] ? G.holdings[a.id].cost : 0; });
      return note('Ativos fictícios. Ações e fundos variam todo dia (taxa de 0,5%); fundos pagam dividendos mensais.')
        + `<div class="kpis">${kpi('moneybag', 'Carteira', short(total))}${kpi('chart', 'Resultado aberto', short(total - cost), color(total - cost))}</div>`
        + Object.keys(kinds).map(k => section(...kinds[k]) + '<div class="grid">' + DATA.assets.filter(a => a.kind === k).map(a => {
          const m = G.market[a.id], h = G.holdings[a.id], value = E.assetValue(a.id), prev = m.hist[m.hist.length - 2] || m.price;
          const change = (m.price / prev - 1) * 100;
          const info = a.kind === 'fixa' ? ((Math.pow(1 + a.rate, 30) - 1) * 100).toFixed(2).replace('.', ',') + '% ao mês' : `<span class="${color(change)}">${change.toFixed(2).replace('.', ',')}% hoje</span>`;
          /* a posição aparece sempre, para os campos de valor não mudarem de lugar */
          return `<div class="card">${head(kinds[k][0], a.name, `<span class="tag">Risco ${a.risk.toLowerCase()}</span>`, k === 'fii' ? 2 : k === 'acao' ? 1 : 0)}${row('Cotação', full.format(m.price))}${row('Rendimento', info)}${a.div ? row('Dividendo mensal', (a.div * 100).toLocaleString('pt-BR') + '%') : ''}${spark(m.hist)}${row('Sua posição', short(value))}${row('Lucro/prejuízo', h ? signed(value - h.cost) : short(0))}<div class="actions"><input type="text" inputmode="decimal" maxlength="24" autocomplete="off" placeholder="Valor em R$" id="inv-${a.id}" aria-label="Valor para aplicar em ${a.name}">${btn('invest', 'Aplicar', a.id, 'primary', G.money < 10)}</div><div class="actions">${btn('investAll', 'Aplicar 25% do saldo', a.id, 'blue', G.money < 40)}${h ? btn('redeem', 'Resgatar 50%', a.id + ',0.5') + btn('redeem', 'Resgatar tudo', a.id + ',1') : ''}</div></div>`;
        }).join('') + '</div>').join('');
    },

    bank() {
      const filters = [['all', 'Tudo'], ['gain', 'Entradas'], ['loss', 'Saídas']];
      const items = G.log.filter(l => ui.filter === 'all' || l.kind === ui.filter).slice(0, 80);
      return `<div class="kpis">${kpi('cash', 'Conta corrente', short(G.money), color(G.money))}${kpi('chest', 'Poupança', short(G.savings), 'green')}${kpi('card', 'Dívidas', short(E.debt()), E.debt() ? 'red' : '')}${kpi('bank', 'Crédito disponível', short(E.creditLimit()))}</div>`
        + section('chest', 'Poupança') + `<div class="card" data-tour="savings"><div class="sub">Rende 0,025% ao dia, sem risco.</div><div class="actions"><input type="text" inputmode="decimal" maxlength="24" autocomplete="off" id="sav" placeholder="Valor em R$" aria-label="Valor da poupança"></div><div class="actions">${btn('deposit', 'Depositar', '', 'primary', G.money <= 0)}${btn('withdraw', 'Sacar', '', 'blue', G.savings <= 0)}</div><div class="actions">${btn('depositAll', 'Depositar tudo', '', '', G.money <= 0)}${btn('withdrawAll', 'Sacar tudo', '', '', G.savings <= 0)}</div></div>`
        + `<div class="actions" data-tour="loans-link">${btn('go', icon('card') + 'Empréstimos e dívidas', 'more,loans', 'blue')}</div>`
        + section('calendar', 'Resumo do mês') + monthSummary()
        + section('receipt', 'Extrato') + `<div class="card"><div class="actions ranges">${filters.map(f => btn('filter', f[1], f[0], ui.filter === f[0] ? 'buy' : '')).join('')}</div>${logList(items)}</div>`;
    },

    loans() {
      const loans = G.loans.map(l => {
        const t = DATA.loans.find(x => x.id === l.type);
        return `<div class="card">${head('receipt', t.name, (l.rate * 100).toLocaleString('pt-BR') + '% ao dia', 2)}${row('Saldo devedor', `<span class="red">${short(l.balance)}</span>`)}${row('Parcela diária', short(l.payment))}${bar((1 - l.balance / l.principal) * 100)}<div class="actions">${btn('repay', 'Pagar 25%', l.id + ',0.25', 'blue', G.money < l.balance * 0.25)}${btn('repay', 'Quitar · ' + short(l.balance), l.id + ',1', 'primary', G.money < l.balance)}</div></div>`;
      }).join('');
      return `<div class="kpis">${kpi('card', 'Dívidas', short(E.debt()), E.debt() ? 'red' : '')}${kpi('bank', 'Crédito disponível', short(E.creditLimit()))}</div>`
        + section('bank', 'Pedir empréstimo') + '<div class="grid">' + DATA.loans.map((t, i) => {
          const max = E.loanMax(t.id);
          return `<div class="card">${head(['coin', 'card', 'bank', 'office'][i % 4], t.name, `${t.days} parcelas diárias`, i % 4)}${row('Juros', (t.rate * 100).toLocaleString('pt-BR') + '% ao dia')}${row('Seu máximo', short(max))}<div class="actions"><input type="text" inputmode="decimal" maxlength="24" autocomplete="off" id="loan-${t.id}" placeholder="Valor em R$" aria-label="Valor do ${t.name}">${btn('borrow', 'Contratar', t.id, 'primary', max < 100)}</div></div>`;
        }).join('') + '</div>' + section('receipt', 'Minhas dívidas') + (loans ? `<div class="grid">${loans}</div>` : empty('Nenhuma dívida.'));
    },

    awards() {
      const n = Object.keys(G.achievements).length;
      return `<div class="card gold">${head('trophy', `${n} de ${DATA.achievements.length} desbloqueadas`, 'Cada conquista paga um prêmio', 3)}${bar((n / DATA.achievements.length) * 100, 'gold')}</div><div class="gap"></div><div class="grid">`
        + DATA.achievements.map(a => {
          const day = G.achievements[a.id], got = day !== undefined;
          return `<div class="card ${got ? 'gold' : 'locked'}">${head(a.icon, a.name, got ? 'Conquistada em ' + dateText(day) : 'Bloqueada', 3)}${row('Prêmio', short(a.reward))}</div>`;
        }).join('') + '</div>';
    },

    stats() {
      const h = G.history.slice(-ui.range), s = G.stats;
      /* agrupa dias para suavizar receitas e despesas em períodos longos */
      const size = ui.range > 90 ? 7 : 1, groups = [];
      for (let i = h.length; i > 0; i -= size) {
        const part = h.slice(Math.max(0, i - size), i);
        const avg = k => part.reduce((t, x) => t + x[k], 0) / part.length;
        groups.unshift({ income: avg('income'), expense: avg('expense') });
      }
      const income = h.reduce((t, x) => t + x.income, 0), expense = h.reduce((t, x) => t + x.expense, 0);
      return note('Compras e vendas de bens não contam como lucro.')
        + `<div class="actions ranges">${[30, 90, 360].map(r => btn('range', r + ' dias', r, ui.range === r ? 'buy' : '')).join('')}</div>`
        + `<div class="kpis">${kpi('cash', 'Receitas no período', short(income), 'green')}${kpi('receipt', 'Despesas no período', short(expense), expense ? 'red' : '')}${kpi('stack', 'Lucro no período', short(income - expense), color(income - expense))}${kpi('crown', 'Maior patrimônio', short(s.peak), 'goldtext')}</div>`
        + section('chart', 'Gráficos') + '<div class="grid">'
        + chart([{ name: 'Patrimônio', key: 'worth', color: chartColors.worth, values: h.map(x => x.worth) }], 'Patrimônio')
        + chart([{ name: 'Receitas', key: 'income', color: chartColors.income, values: groups.map(x => x.income) }, { name: 'Despesas', key: 'expense', color: chartColors.expense, values: groups.map(x => x.expense) }], 'Receitas e despesas por dia')
        + chart([{ name: 'Lucro', key: 'profit', color: chartColors.profit, values: groups.map(x => x.income - x.expense) }], 'Lucro líquido por dia')
        + '</div>' + section('star', 'Sua trajetória') + `<div class="card">${row('Dia atual', Number(G.day) + 1)}${row('Turnos trabalhados', s.shifts)}${row('Total ganho', short(s.earned))}${row('Total gasto em despesas', short(s.spent))}${row('Contratações / demissões', s.hired + ' / ' + s.fired)}${row('Eventos vividos', s.events)}${row('Integridade do progresso', G.integrity === 'ok' ? '<span class="green">Verificado</span>' : '<span class="goldtext">Importado sem selo</span>')}</div>`;
    },

    settings() {
      return (storageOk ? '' : `<div class="card tip">${icon('warn')}<p class="red">O salvamento foi bloqueado. Use "Exportar" para não perder o progresso.</p></div>`)
        + `<div class="grid"><div class="card">${head('save', 'Salvamento', lastSaved ? 'Último: ' + lastSaved.toLocaleTimeString('pt-BR') : 'Ainda não salvo nesta sessão')}<div class="actions">${btn('save', 'Salvar agora', '', 'primary')}${btn('loadSave', 'Carregar último salvamento', '', 'blue')}</div></div>`
        + `<div class="card">${head('chest', 'Cópia de segurança', 'Leve seu progresso para outro aparelho', 3)}<div class="actions">${btn('exportSave', 'Exportar', '', 'blue')}${btn('importSave', 'Importar')}</div></div>`
        + `<div class="card">${head('cap', 'Tutorial', 'Rever o passo a passo com o guia', 1)}<div class="actions">${btn('tour', 'Reiniciar tutorial', '', 'blue')}</div></div>`
        + `<div class="card">${head('rocket', 'Recomeçar', 'Apaga o progresso atual', 2)}<div class="actions">${btn('askReset', 'Reiniciar jogo', '', 'danger')}</div></div>`
        + `<div class="card">${head('bulb', 'Como jogar', 'O jogo salva sozinho neste aparelho', 3)}<p class="sub">Trabalhe, abra um negócio, contrate, melhore e diversifique. Cada dia dura ${DATA.secondsPerDay.toLocaleString('pt-BR')} s em 1x. Com o jogo fechado, o tempo não passa.</p></div></div>`;
    },

    help() {
      const topics = [
        ['coin', 'Topo da tela', 'Saldo, patrimônio, lucro por dia e data. Os botões pausam o tempo ou aceleram para 1x, 2x e 5x.'],
        ['home', 'Início', 'Meta, resumo diário, gráfico, composição do patrimônio e últimas movimentações. A dica do topo leva direto ao próximo passo.'],
        ['briefcase', 'Trabalho', 'Trabalhar paga na hora e gasta energia (volta 14 por dia). Turnos trazem XP e promoções. Matricular em cursos libera empregos melhores.'],
        ['store', 'Negócios', 'Comprar abre empresas e filiais. Melhorar aumenta a receita e as vagas. Vender desliga a equipe com rescisão.'],
        ['people', 'Equipe', 'Contratar, Treinar, Aumento e Demitir. Em Carreira e treinos: áreas, promoções e cargos. Um gerente nomeado pode contratar e decidir sozinho.'],
        ['warn', 'Mercado e decisões', 'Em Negócios, Mercado: cada situação mostra custos e riscos antes da escolha. Há 15 dias para responder. Concorrentes pedem campanha, preço ou aquisição.'],
        ['house', 'Imóveis e veículos', 'Imóveis pagam aluguel e podem ser reformados até 3 vezes. Carros liberam o emprego de motorista e dão bônus às empresas.'],
        ['chart', 'Investimentos', 'Digite um valor e toque em Aplicar, ou use Aplicar 25% do saldo. Resgatar devolve metade ou tudo. Ações e fundos podem cair.'],
        ['chest', 'Banco', 'Depositar, Sacar, Depositar tudo e Sacar tudo movem a poupança. O extrato filtra entradas e saídas; receitas e custos diários somam uma linha por mês.'],
        ['card', 'Empréstimos', 'Contratar libera o dinheiro e cobra parcelas diárias. Pagar 25% ou Quitar reduz a dívida antes do prazo.'],
        ['gear', 'Configurações', 'Salvar agora, Carregar, Exportar e Importar o progresso, Reiniciar tutorial e Reiniciar jogo.']
      ];
      return `<div class="card gold help-hero">${Art.guide('happy')}<div><h3>Precisa de uma mão?</h3><p class="sub">Reveja o passo a passo quando quiser. Seu dinheiro e seu progresso não mudam.</p></div></div>`
        + `<div class="actions">${btn('tour', 'Ver o tutorial', '', 'primary')}</div><div class="gap"></div><div class="grid">`
        + topics.map(([ic, name, text], i) => `<div class="card">${head(ic, name, '', i % 4)}<p class="sub">${text}</p></div>`).join('') + '</div>';
    }
  };

  /* ---------- Mercado: decisões, concorrentes e preços ---------- */
  const percent = m => `${m > 1 ? '+' : ''}${Math.round((m - 1) * 100)}%`;
  const effectText = ([label, mult, days]) => (DATA.effects[label].on === 'cost' ? 'custos ' : 'receita ') + percent(mult) + ' por ' + days + ' dias';
  /* O texto de cada opção sai dos mesmos números que o motor aplica */
  function consequences(p, o) {
    const cost = E.costOf(p, o), seen = E.preview(p, o), list = [];
    if (cost) list.push(`<b class="red">Custa ${short(cost)}</b>`);
    if (o.now) list.push(`<b class="green">Recebe ${short(o.now * p.scale)} agora</b>`);
    seen.effects.forEach(e => list.push(effectText(e)));
    if (seen.later) {
      const { days, chance, win, lose } = seen.later;
      const result = v => (v > 0 ? 'recebe ' + short(v) : v < 0 ? 'paga ' + short(-v) : 'nada acontece');
      list.push(`em ${days} dias: ` + (chance ? `${Math.round(chance * 100)}% ${result(win)}; ${Math.round((1 - chance) * 100)}% ${result(lose)}` : result(lose)));
    }
    if (o.morale) list.push(`moral da equipe vai a ${o.morale}%`);
    if (o.rival) list.push('concorrente perde força');
    if (o.price) list.push('preço baixo nas empresas deste tipo (receita -7%)');
    if (o.vacant) list.push(`imóvel vago por ${o.vacant} dias`);
    return list.join(' · ') || 'Sem custo e sem efeito';
  }
  function decisionCard(p) {
    const s = DATA.situations[p.key], b = G.businesses.find(x => x.id === p.biz);
    const prop = s.scope === 'property' && G.properties.find(x => x.id === p.ref);
    const rival = s.scope === 'rival' && G.rivals.find(x => x.id === p.ref);
    const where = rival ? DATA.rivalNames[rival.name] : b ? esc(b.name) : prop ? DATA.properties.find(t => t.id === prop.type).name : s.scope === 'money' ? 'Oportunidade' : 'Todas as empresas';
    const left = Math.max(0, p.day + 15 - G.day);
    return `<div class="card decision">${head(s.scope === 'money' ? 'moneybag' : s.scope === 'rival' ? 'store' : 'warn', s.title, where, s.scope === 'money' ? 1 : 3)}<p>${s.text}</p>${s.scope !== 'money' && s.scope !== 'property' && s.options.some(o => E.preview(p, o).protected) ? '<div class="sub green">Gerente: prejuízos pela metade (já calculado abaixo).</div>' : ''}<div class="sub">Responda em ${left} dia(s), ou vale a opção marcada como padrão.</div>`
      + s.options.map(o => `<div class="choice"><div class="sub">${consequences(p, o)}</div>${btn('choose', o.label + (o.def ? ' (padrão)' : ''), p.id + ',' + o.id, E.costOf(p, o) ? 'buy' : 'blue', G.money < E.costOf(p, o))}</div>`).join('') + '</div>';
  }
  views.market = () => {
    const decisions = G.pending.map(decisionCard).join('');
    const waiting = G.later.map(x => row(DATA.situations[x.key].title, `em ${x.day - G.day} dia(s)`)).join('');
    const rivals = G.rivals.map(r => {
      const type = DATA.businesses.find(t => t.id === r.type);
      const mine = G.businesses.filter(b => b.type === r.type);
      const lost = mine.reduce((t, b) => t + E.report(b).lost, 0) / Math.max(1, mine.length);
      return `<div class="card">${head(type.icon, DATA.rivalNames[r.name], `${type.name} · ${r.units} unidade(s)`, 2)}${row('Força', Math.round(r.power * 100) + '%')}${bar((r.power / 0.3) * 100, 'red')}${row('Suas vendas perdem', `<span class="red">${Math.round(lost * 100)}%</span>`)}`
        + `<div class="actions">${btn('campaign', r.cool > G.day ? `Campanha em ${r.cool - G.day} dias` : 'Campanha · ' + short(E.campaignCost(r)), r.id, 'buy', r.cool > G.day || G.money < E.campaignCost(r))}${btn('buyRival', 'Adquirir · ' + short(E.buyoutCost(r)), r.id, 'blue', G.money < E.buyoutCost(r))}</div></div>`;
    }).join('');
    const prices = G.businesses.map((b, i) => {
      const r = E.report(b);
      return `<div class="card">${head(DATA.businesses.find(t => t.id === b.type).icon, esc(b.name), DATA.prices.find(x => x.id === b.price).name, i % 4)}${row('Receita/dia', `<span class="green">${short(r.revenue)}</span>`)}${r.lost ? row('Concorrência', `<span class="red">-${Math.round(r.lost * 100)}%</span>`) : ''}<div class="prices">${DATA.prices.map(x => btn('setPrice', x.name.replace('Preço ', ''), b.id + ',' + x.id, b.price === x.id ? 'buy' : '')).join('')}</div></div>`;
    }).join('');
    return section('bulb', `Decisões pendentes (${G.pending.length})`) + (decisions ? `<div class="grid">${decisions}</div>` : empty('Nenhuma decisão no momento. Elas aparecem com o passar dos dias.'))
      + (waiting ? section('calendar', 'Aguardando resultado') + `<div class="card">${waiting}</div>` : '')
      + section('store', 'Concorrentes') + (rivals ? `<div class="grid">${rivals}</div>` : empty('Nenhum concorrente disputando seus clientes.'))
      + section('cash', 'Estratégia de preços') + note(DATA.prices.map(x => `<b>${x.name}:</b> ${x.desc}.`).join('<br>')) + (prices ? `<div class="grid">${prices}</div>` : empty('Abra uma empresa para escolher preços.'));
  };

  /* ---------- As cinco áreas ---------- */
  const EXTRAS = [
    ['loans', 'card', 'Empréstimos', 'Crédito e dívidas'], ['awards', 'trophy', 'Conquistas', 'Prêmios e medalhas'],
    ['stats', 'chart', 'Estatísticas', 'Gráficos e histórico'], ['settings', 'gear', 'Configurações', 'Salvar e reiniciar'],
    ['help', 'bulb', 'Tutorial e Ajuda', 'Aprenda e reveja']
  ];
  const areas = {
    home: () => views.home(),
    work() {
      const lv = E.level(), base = E.xpFor(lv), next = E.xpFor(lv + 1);
      return hero('work', 'Trabalho')
        + `<div class="card" data-tour="career">${row(`${icon('star')} Nível profissional ${lv}`, `${G.xp - base} / ${next - base} XP`)}${bar(((G.xp - base) / (next - base)) * 100, 'gold')}${row(`${icon('bolt')} Energia`, Math.round(G.energy) + ' / 100')}${bar(G.energy)}<div class="sub">+14 por dia${G.speed ? '' : ' · o tempo está pausado'}</div></div><div class="gap"></div>`
        + segments('work', [['jobs', 'Empregos'], ['career', 'Evolução e cursos']]) + views[ui.work]();
    },
    business: () => hero('business', 'Negócios') + segments('business', [['mine', 'Empresas'], ['staff', 'Equipe'], ['shop', 'Comprar'], ['market', 'Mercado' + (G.pending.length ? ` <i class="badge">${G.pending.length}</i>` : '')]]) + views[ui.business](),
    wealth: () => hero('wealth', 'Patrimônio') + segments('wealth', [['property', 'Imóveis'], ['vehicle', 'Veículos'], ['invest', 'Investir'], ['bank', 'Banco']]) + views[ui.wealth](),
    more() {
      if (ui.more === 'hub') return hero('more', 'Mais') + `<div class="menu-tiles">${EXTRAS.map(([id, ic, name, sub]) => `<button type="button" class="tile" data-act="sub" data-args="more,${id}">${icon(ic)}<b>${name}</b><small>${sub}</small></button>`).join('')}</div>`;
      const page = EXTRAS.find(x => x[0] === ui.more);
      return `<button type="button" class="back" data-act="sub" data-args="more,hub">${icon('back')}Voltar</button>` + hero('more', page[2]) + views[ui.more]();
    }
  };

  /* Atualiza o DOM sem recriar os elementos (preserva cliques, foco e texto digitado). */
  function patch(from, to) {
    const a = [...from.childNodes], b = [...to.childNodes];
    b.forEach((n, i) => {
      const o = a[i];
      if (!o) from.appendChild(n);
      else if (o.nodeName !== n.nodeName) from.replaceChild(n, o);
      else if (n.nodeType === 3) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
      else if (n.nodeType === 1) {
        [...o.attributes].forEach(at => { if (!n.hasAttribute(at.name)) o.removeAttribute(at.name); });
        [...n.attributes].forEach(at => { if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value); });
        if (n.nodeName === 'SELECT') { if (document.activeElement !== o) { patch(o, n); o.value = o.querySelector('[selected]')?.value ?? o.value; } }
        else if (n.nodeName !== 'INPUT') patch(o, n);
      }
    });
    a.slice(b.length).forEach(n => n.remove());
  }
  function setHTML(el, html) {
    if (el.innerHTML === '') { el.innerHTML = html; return; }
    const next = el.cloneNode(false);
    next.innerHTML = html;
    patch(el, next);
  }

  function render() {
    const f = E.flows(), pill = (ic, label, value, cls) => `<div class="pill">${icon(ic)}<div><small>${label}</small><strong class="${cls}">${value}</strong></div></div>`;
    /* valores compactos para caber nas três pílulas do topo */
    const tiny = v => (Math.abs(v) >= 1e4 && Math.abs(v) < 1e5 ? 'R$ ' + (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : short(v).replace(/(\d),\d{2}$/, (m, d) => (Math.abs(v) >= 1000 ? d : m)));
    setHTML($('#hud'), pill('coin', 'Saldo', tiny(G.money), G.money < 0 ? 'red' : 'green') + pill('moneybag', 'Patrimônio', tiny(E.netWorth()), 'goldtext') + pill('stack', 'Lucro/dia', tiny(f.profit), color(f.profit)));
    setHTML($('#date'), `${icon('calendar')}<span>${dateText(G.day)}<i> · </i><b>dia ${G.day + 1}</b></span>`);
    document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', +b.dataset.speed === G.speed));
    setHTML($('#tabs'), TABS.map(([id, ic, name]) => `<button type="button" data-view="${id}" class="${id === view ? 'active' : ''}"${id === view ? ' aria-current="page"' : ''}>${icon(ic)}<span>${name}</span>${id === 'business' && G.pending.length ? `<i class="badge">${G.pending.length}</i>` : ''}</button>`).join(''));
    /* tela nova entra animada; a mesma tela é apenas atualizada */
    const key = view + '/' + (ui[view] || '');
    const box = $('#view');
    if (key !== shown) {
      shown = key;
      box.innerHTML = `<div class="screen">${areas[view]()}</div>`;
    } else setHTML(box.firstElementChild, areas[view]());
  }

  const PARTS = { home: [], work: ['jobs', 'career'], business: ['mine', 'staff', 'shop', 'market'], wealth: ['property', 'vehicle', 'invest', 'bank'], more: ['hub', 'loans', 'awards', 'stats', 'settings', 'help'] };
  function go(area, part) {
    if (!Object.prototype.hasOwnProperty.call(PARTS, area) || (part && !PARTS[area].includes(part))) return;
    view = area;
    if (part) ui[area] = part;
    render();
    window.scrollTo(0, 0);
  }

  /* ---------- Avisos e janelas ---------- */
  function toast(text, kind = 'info') {
    const box = $('#toasts'), el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = icon({ gain: 'check', loss: 'warn', gold: 'trophy', info: 'bulb' }[kind] || 'bulb') + `<span>${esc(clean(text))}</span>`;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.remove(), 3500);
  }
  let modalActions = [];
  const lockScreen = on => ['#topbar', '#view', '#tabs', '#tour'].forEach(s => { $(s).inert = on; });
  function modal(html, buttons) {
    modalActions = buttons;
    $('#modal .box').innerHTML = html + `<div class="actions">${buttons.map((b, i) => `<button type="button" class="btn ${b[2] || ''}" data-modal="${i}">${b[0]}</button>`).join('')}</div>`;
    $('#modal').hidden = false;
    lockScreen(true);
  }
  const closeModal = () => { $('#modal').hidden = true; lockScreen(false); lastTime = Date.now(); };
  const confirmBox = (text, yes, fn) => modal(`${icon('warn')}<h2>${text}</h2>`, [['Cancelar', closeModal], [yes, () => { closeModal(); fn(); }, 'danger']]);

  /* ---------- Salvamento ---------- */
  function save() {
    if (stale) return false;
    const ok = Security.save(G);
    if (ok) lastSaved = new Date();
    if (ok !== storageOk) {
      storageOk = ok;
      if (!ok) toast('Não foi possível salvar. Exporte uma cópia em Configurações.', 'loss');
    }
    return ok;
  }
  function startNew() {
    Security.clearBackup();
    G = E.newGame();
    view = 'home'; shown = ''; ui.hireFor = 0; ui.more = 'hub'; elapsed = 0;
    save();
    render();
  }
  /* Carrega apenas salvamentos que a tela consegue desenhar. */
  function restore(data) {
    const previous = G;
    if (!E.load(data)) return false;
    G = E.state;
    try { Object.values(views).forEach(v => v()); E.flows(); }
    catch (e) { if (previous) { E.load(previous); G = previous; } return false; }
    ui.hireFor = 0;
    return true;
  }

  /* O jogo aberto em outra aba gravou um progresso mais novo: esta não pode gravar por cima dele. */
  function resume() {
    const latest = Security.load();
    if (!latest.state || !restore(latest.state)) return toast('Não foi possível carregar o progresso.', 'loss');
    stale = false; shown = ''; closeModal(); render();
  }
  window.addEventListener('storage', ev => {
    if (ev.key !== Security.KEY || ev.newValue === null) return;
    stale = true;
    modal(`${icon('warn')}<h2>Jogo aberto em outra janela</h2><p>Esta janela foi pausada para não apagar o progresso feito na outra.</p>`, [['Continuar aqui', resume, 'primary']]);
  });

  /* ---------- Ações dos botões ---------- */
  /* Valores como se escreve no Brasil: 1.000 é mil e 10,50 é dez e cinquenta. Também aceita 10.50. */
  function parseAmount(t) {
    const s = String(t).replace(/R\$|\s/g, '');
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(s)) return Number(s.replace(/\./g, '').replace(',', '.'));
    return /^\d+([.,]\d{1,2})?$/.test(s) ? Number(s.replace(',', '.')) : NaN;
  }
  const typed = id => ((document.getElementById(id) || {}).value || '').trim();
  /* Texto que não é um valor nunca vira uma quantia "parecida": a operação é recusada. */
  const withAmount = (id, operation) => {
    const value = parseAmount(typed(id));
    if (typed(id) && Number.isNaN(value)) return { ok: false, msg: 'Valor não reconhecido. Exemplo: 1.000,50' };
    return after(operation(value), id);
  };
  const clear = id => { const el = document.getElementById(id); if (el) el.value = ''; };
  const after = (r, id) => { if (r.ok) clear(id); return r; };
  const actions = {
    work: id => E.work(id),
    study: id => E.study(id),
    buyBusiness: id => E.buyBusiness(id),
    upgradeBusiness: id => E.upgradeBusiness(+id),
    manage: id => { ui.hireFor = +id; go('business', 'staff'); },
    go: (area, part) => go(area, part),
    sub: (area, part) => go(area, part),
    sellBusiness: id => confirmBox('Vender esta empresa? A equipe será desligada com rescisão.', 'Vender', () => finish(E.sellBusiness(+id))),
    hire: (b, c) => E.hire(+b, +c),
    fire: (b, s) => confirmBox('Demitir este funcionário?', 'Demitir', () => finish(E.fire(+b, +s))),
    train: (b, s) => E.train(+b, +s),
    raise: (b, s) => E.raise(+b, +s),
    refreshCandidates: b => E.refreshCandidates(+b),
    career: s => { ui.openStaff = ui.openStaff === +s ? 0 : +s; },
    coach: (b, s, a) => E.coach(+b, +s, a),
    promote: (b, s) => E.promote(+b, +s),
    appoint: (b, s, p) => E.appoint(+b, +s, p),
    demote: (b, s) => confirmBox('Retirar o cargo? A moral vai cair.', 'Retirar', () => finish(E.demote(+b, +s))),
    setAuto: b => E.setAuto(+b),
    choose: (id, option) => E.choose(+id, option),
    campaign: id => E.campaign(+id),
    buyRival: id => confirmBox('Comprar e fechar este concorrente?', 'Adquirir', () => finish(E.buyRival(+id))),
    setPrice: (b, p) => E.setPrice(+b, p),
    buyProperty: id => E.buyProperty(id),
    reformProperty: id => E.reformProperty(+id),
    sellProperty: id => confirmBox('Vender este imóvel?', 'Vender', () => finish(E.sellProperty(+id))),
    buyVehicle: id => E.buyVehicle(id),
    sellVehicle: id => confirmBox('Vender este veículo?', 'Vender', () => finish(E.sellVehicle(+id))),
    invest: id => withAmount('inv-' + id, v => E.invest(id, v)),
    investAll: id => E.invest(id, Math.floor(G.money * 25) / 100),
    redeem: (id, f) => E.redeem(id, +f),
    deposit: () => withAmount('sav', E.deposit),
    withdraw: () => withAmount('sav', E.withdraw),
    depositAll: () => E.deposit(G.money),
    withdrawAll: () => E.withdraw(G.savings),
    borrow: id => withAmount('loan-' + id, v => E.borrow(id, v)),
    repay: (id, f) => E.repay(+id, +f),
    filter: f => { ui.filter = f; },
    range: r => { ui.range = +r; },
    save: () => (save() ? { ok: true, msg: 'Jogo salvo.' } : { ok: false, msg: 'Não foi possível salvar.' }),
    loadSave: () => confirmBox('Voltar ao último salvamento?', 'Carregar', () => { const found = Security.load(), ok = restore(found.state); shown = ''; render(); toast(!ok ? 'Nenhum salvamento válido.' : found.recovered ? 'O último salvamento estava danificado. Carregamos a cópia anterior.' : 'Jogo carregado.', ok && !found.recovered ? 'gain' : 'loss'); }),
    exportSave: () => {
      modal('<h2>Exportar</h2><p class="sub">Copie o texto abaixo e guarde em um lugar seguro.</p><textarea id="code" readonly rows="6"></textarea>', [['Fechar', closeModal], ['Copiar', () => {
        const t = $('#code'); t.select();
        const fallback = () => toast(document.execCommand('copy') ? 'Copiado!' : 'Selecione e copie o texto.');
        if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => toast('Copiado!'), fallback); else fallback();
      }, 'primary']]);
      $('#code').value = Security.seal(G);
    },
    importSave: () => {
      modal('<h2>Importar</h2><p class="sub">Cole o texto exportado. O progresso atual será substituído.</p><textarea id="code" rows="6" spellcheck="false" autocomplete="off"></textarea>', [['Cancelar', closeModal], ['Importar', () => {
        const file = Security.open($('#code').value.trim());
        if (!file.ok) return toast('Código inválido, alterado ou corrompido. Nada foi mudado.', 'loss');
        const apply = () => {
          if (!restore(file.state)) return toast('Não foi possível importar.', 'loss');
          closeModal(); shown = ''; save(); render(); toast('Progresso importado.', 'gain');
        };
        if (!file.legacy) return apply();
        confirmBox('Este código é antigo e não tem selo de integridade. Importar mesmo assim?', 'Importar', apply);
      }, 'primary']]);
      $('#code').maxLength = Security.MAX_TEXT;
    },
    tour: () => { Tour.start(0); },
    askReset: () => confirmBox('Apagar todo o progresso e recomeçar com R$ 100?', 'Reiniciar', () => { startNew(); toast('Novo jogo iniciado.'); })
  };

  function finish(result) {
    if (result && result.msg) toast(result.msg, result.ok ? 'gain' : 'loss');
    if (result && result.ok) {
      E.checkAchievements().forEach(m => toast(m.text, m.kind));
      save();
    }
    render();
  }

  function coins(x, y) {
    for (let i = 0; i < 6; i++) {
      const el = document.createElement('div');
      el.className = 'fly';
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.setProperty('--dx', (i - 2.5) * 24 + 'px');
      el.style.setProperty('--dy', -60 - (i % 3) * 24 + 'px');
      el.innerHTML = icon('coin');
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 850);
    }
  }

  function setSpeed(s) { G.speed = s; elapsed = 0; lastTime = Date.now(); render(); }

  /* Falhas viram um aviso genérico: nada de pilha, caminhos ou dados na tela. */
  let lastFailure = 0;
  function failed() {
    if (Date.now() - lastFailure < 5000) return;
    lastFailure = Date.now();
    toast('Algo deu errado. Seu último salvamento está preservado.', 'loss');
  }
  window.addEventListener('error', ev => { ev.preventDefault(); failed(); });
  window.addEventListener('unhandledrejection', ev => { ev.preventDefault(); failed(); });

  Tour.init({
    state: () => G,
    go,
    ended: status => {
      lastTime = Date.now();
      toast(status === 'done' ? 'Tutorial concluído. Bom jogo!' : 'Você pode rever em Mais, Tutorial e Ajuda.');
    }
  });

  document.addEventListener('click', ev => {
    const el = ev.target.closest('button');
    if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.modal !== undefined) { modalActions[+d.modal][1](); return; }
    if (d.view && TABS.some(t => t[0] === d.view)) {
      /* tocar de novo na área "Mais" volta ao menu dela */
      if (d.view === 'more' && view === 'more') ui.more = 'hub';
      go(d.view);
      Tour.touched(el);
      return;
    }
    if (d.speed !== undefined) { if (['0', '1', '2', '5'].includes(d.speed)) { setSpeed(+d.speed); save(); } return; }
    if (d.act && Object.prototype.hasOwnProperty.call(actions, d.act)) {
      const box = el.getBoundingClientRect(), before = G.money;
      finish(actions[d.act](...(d.args ? d.args.split(',') : [])));
      if (G.money > before) coins(box.left + box.width / 2, box.top);
      Tour.touched(el);
    }
  });
  document.addEventListener('change', ev => {
    if (ev.target.dataset && ev.target.dataset.change === 'hireFor') { ui.hireFor = +ev.target.value; ev.target.blur(); render(); }
  });
  document.addEventListener('keydown', ev => {
    if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(ev.target.tagName) || !$('#modal').hidden || Tour.active) return;
    if (ev.code === 'Space') { ev.preventDefault(); setSpeed(G.speed ? 0 : 1); }
    else if (['1', '2', '5'].includes(ev.key)) setSpeed(+ev.key);
  });

  /* ---------- Botão "voltar" do Android (plugin @capacitor/app) ---------- */
  function back() {
    if (!$('#modal').hidden) {
      const names = modalActions.map(b => b[0]);
      const safe = ['Cancelar', 'Fechar', 'Continuar', 'Começar'].find(n => names.includes(n));
      if (safe) modalActions[names.indexOf(safe)][1]();
      /* na apresentação, "voltar" sai do app; ela reaparece na próxima abertura */
      return !names.includes('Começar tutorial');
    }
    if (Tour.active) {
      if (!Tour.index) return false;
      Tour.prev();
      return true;
    }
    if (view === 'more' && ui.more !== 'hub') { go('more', 'hub'); return true; }
    if (view !== 'home') { go('home'); return true; }
    return false;
  }
  const app = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (app) app.addListener('backButton', () => { if (!back()) { save(); app.exitApp(); } });

  /* ---------- Relógio ---------- */
  setInterval(() => {
    const now = Date.now(), delta = Math.max(0, Math.min(1000, now - lastTime));
    lastTime = now;
    if (!G.speed || document.hidden || Tour.active || !$('#modal').hidden) return;
    elapsed += delta * G.speed;
    const length = DATA.secondsPerDay * 1000;
    let days = 0;
    while (elapsed >= length && days < 5) {
      elapsed -= length;
      days++;
      const messages = E.tick();
      if (!messages) { G.speed = 0; failed(); break; }
      messages.forEach(m => toast(m.text, m.kind));
    }
    if (days) { if (G.day % 4 === 0) save(); render(); }
  }, 100);
  window.addEventListener('pagehide', () => save());
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else lastTime = Date.now(); });

  /* ---------- Início ---------- */
  $('[data-speed="0"]').innerHTML = icon('pause');
  const stored = Security.load(), tutorial = Tour.read();
  const restored = !!(stored.state && restore(stored.state));
  if (!restored) G = E.newGame();
  render();

  /* Jogador novo: sem salvamento (nem recusado) e sem ter respondido à apresentação. */
  const newPlayer = tutorial ? tutorial.status === 'intro' : !restored && !stored.rejected;
  const resumeTour = () => { if (tutorial && tutorial.status === 'active') Tour.start(tutorial.step); };

  if (newPlayer || (!restored && !stored.rejected && tutorial && tutorial.status === 'active')) {
    Tour.write('intro');
    modal(`${Art.guide('excited')}<h2>Meu Primeiro Milhão</h2><p>Bem-vindo ao Meu Primeiro Milhão! ${icon('moneybag')} Sua jornada começa com pouco dinheiro, mas com boas decisões você poderá construir seu próprio império. Vou ensinar tudo o que você precisa saber!</p>`, [
      ['Começar tutorial', () => { closeModal(); save(); Tour.start(0); }, 'primary'],
      ['Pular tutorial', () => { closeModal(); save(); Tour.write('skipped'); }]]);
  } else if (restored) {
    const notice = stored.recovered ? '<p class="red"><b>O último salvamento estava danificado ou alterado. Restauramos a cópia anterior.</b></p>' : '';
    modal(`${icon(stored.recovered ? 'warn' : 'chest')}<h2>Bem-vindo de volta!</h2>${notice}<p>Dia ${G.day + 1} · Patrimônio <b class="goldtext">${short(E.netWorth())}</b></p>`, [
      ['Novo jogo', () => confirmBox('Apagar o progresso e recomeçar?', 'Recomeçar', () => startNew())],
      ['Continuar', () => { closeModal(); save(); resumeTour(); }, 'primary']]);
    /* cancelar a confirmação mantém a partida salva */
  } else {
    const notice = stored.rejected ? '<p class="red"><b>Não foi possível ler o salvamento (danificado ou alterado). Uma cópia dele foi guardada.</b></p>' : '';
    modal(icon(stored.rejected ? 'warn' : 'moneybag') + '<h2>Meu Primeiro Milhão</h2>' + notice + '<p>Você tem <b class="green">R$ 100,00</b>, nenhuma empresa e um grande sonho.</p><p class="sub">Trabalhe, abra seu primeiro negócio e chegue a R$ 1 milhão — ou a R$ 1 bilhão.</p>', [['Começar', () => { closeModal(); save(); }, 'primary']]);
  }
})();
