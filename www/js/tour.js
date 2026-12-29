'use strict';
/*
 * Tutorial de primeiro acesso. Só orienta: não altera dinheiro, XP nem regras.
 * O andamento fica em uma chave própria, separada do salvamento do jogo.
 */
const Tour = (() => {
  const KEY = 'meuPrimeiroMilhao.tutorial';
  const tab = id => `#tabs [data-view="${id}"]`;
  /* view/part = tela da etapa; sel = elemento real destacado; action = o jogador toca nele para avançar */
  const STEPS = [
    { view: 'home', sel: '#hud', title: 'Seu dinheiro', text: 'Saldo é o que você pode gastar. Ao lado ficam o patrimônio (tudo o que é seu) e o lucro por dia.' },
    { view: 'home', sel: '#clock', title: 'Dia e velocidade', text: 'Cada dia traz rendas e despesas. Escolha pausa, 1x, 2x ou 5x. Durante o tutorial o tempo fica parado.' },
    { view: 'home', sel: tab('work'), action: true, title: 'Hora de trabalhar', text: 'Você está no Início, o resumo do seu império. Toque em Trabalho.' },
    { view: 'work', part: 'jobs', sel: '[data-tour="career"]', title: 'XP e energia', text: 'O XP sobe seu nível e libera empregos. Cada turno gasta energia, que volta 14 por dia.' },
    { view: 'work', part: 'jobs', sel: '[data-tour="job-panfleto"]', mood: 'think', title: 'Empregos', text: 'Cada cartão mostra salário, energia e XP. Cadeado pede nível, curso ou carro. Os cursos ficam em Evolução e cursos.' },
    { view: 'work', part: 'jobs', sel: '[data-tour="job-panfleto"] .btn', action: true, mood: 'excited', title: 'Seu primeiro turno',
      text: () => (ready() ? 'Toque em Trabalhar. É um turno de verdade!' : 'Sem energia agora. Toque em Avançar e trabalhe depois que o tempo passar.') },
    { view: 'work', part: 'jobs', sel: '#hud .pill:first-child', mood: 'excited', title: 'Dinheiro no bolso',
      text: () => (api.state().stats.shifts ? 'O pagamento já caiu no saldo. Junte e abra um negócio!' : 'Cada turno paga na hora, e o valor aparece aqui.') },
    { view: 'work', part: 'jobs', sel: tab('business'), action: true, title: 'Negócios', text: 'Empresas rendem todo dia, mesmo sem você trabalhar. Toque em Negócios.' },
    { view: 'business', part: 'shop', sel: '[data-tour="biz-barraca"]', title: 'Abrir uma empresa', text: 'Comprar abre um negócio. Comprar de novo cria uma filial. Não precisa gastar agora.' },
    { view: 'business', part: 'mine', sel: '#view .segments', mood: 'think', title: 'Administrar', text: 'Em Empresas você melhora ou vende. Em Equipe você contrata, treina, dá aumento, demite e anuncia vagas.' },
    { view: 'business', part: 'mine', sel: tab('wealth'), action: true, title: 'Patrimônio', text: 'Aqui ficam seus bens e o banco. Toque em Patrimônio.' },
    { view: 'wealth', part: 'property', sel: '#view .segments', title: 'Bens e investimentos', text: 'Imóveis pagam aluguel e aceitam reforma. Carros liberam emprego e dão bônus. Em Investir, você aplica e resgata.' },
    { view: 'wealth', part: 'bank', sel: '[data-tour="savings"]', title: 'Banco', text: 'Depositar e Sacar movem dinheiro da poupança, que rende todo dia. Logo abaixo fica o extrato.' },
    { view: 'wealth', part: 'bank', sel: '[data-tour="loans-link"]', mood: 'think', title: 'Empréstimos', text: 'Dão dinheiro agora, com juros e parcelas diárias. Dá para quitar antes. Você não precisa pegar nenhum.' },
    { view: 'wealth', part: 'bank', sel: tab('more'), action: true, title: 'Área Mais', text: 'Falta pouco! Toque em Mais.' },
    { view: 'more', part: 'hub', sel: '#view .menu-tiles', mood: 'excited', title: 'Pronto para começar', text: 'Aqui ficam empréstimos, conquistas, estatísticas, configurações (salvar e reiniciar) e Tutorial e Ajuda. Boa sorte!' }
  ];

  let api = null, active = false, index = 0, timer = null;
  const $ = s => document.querySelector(s);
  const step = () => STEPS[index];
  const ready = () => { const b = $('[data-tour="job-panfleto"] .btn'); return !b || !b.disabled; };

  function read() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY));
      if (d && ['intro', 'active', 'done', 'skipped'].includes(d.status) && Number.isInteger(d.step) && d.step >= 0 && d.step < STEPS.length) return d;
    } catch (e) { /* armazenamento bloqueado ou valor inválido */ }
    return null;
  }
  function write(status, at = 0) {
    try { localStorage.setItem(KEY, JSON.stringify({ status, step: at })); } catch (e) { /* segue sem lembrar */ }
  }

  function draw() {
    const s = step(), box = $('#tour .panel'), text = typeof s.text === 'function' ? s.text() : s.text;
    const last = index === STEPS.length - 1;
    box.innerHTML = `<div class="guide-box">${Art.guide(s.mood || 'happy')}</div>`
      + `<div class="bubble" aria-live="polite"><h2>${s.title}</h2><p>${text}</p>${s.action && ready() ? '<p class="hint">Toque no botão destacado.</p>' : ''}</div>`
      + `<div class="progress"><span>${index + 1} de ${STEPS.length}</span><div class="bar gold"><svg aria-hidden="true"><rect height="100%" width="${((index + 1) / STEPS.length) * 100}%"/></svg></div></div>`
      + `<div class="tour-actions"><button type="button" class="btn" data-tour-act="skip">Pular tutorial</button>`
      + `<button type="button" class="btn blue" data-tour-act="prev"${index ? '' : ' disabled'}>Voltar</button>`
      + `<button type="button" class="btn primary" data-tour-act="next">${last ? 'Concluir' : 'Avançar'}</button></div>`;
    box.classList.remove('enter'); void box.offsetWidth; box.classList.add('enter');
  }

  /* Posiciona o destaque sobre o elemento real e o balão onde não o encubra. */
  function place() {
    if (!active) return;
    const root = $('#tour'), ring = $('#tour .ring'), panel = $('#tour .panel');
    const hidden = !$('#modal').hidden;
    root.hidden = hidden;
    if (hidden) return;
    const el = $(step().sel), h = window.innerHeight;
    ring.hidden = !el;
    let top = 'auto', bottom = 8;
    if (el) {
      const r = el.getBoundingClientRect();
      Object.assign(ring.style, { top: r.top - 6 + 'px', left: r.left - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
      const size = panel.offsetHeight + 16, nav = $('#tabs').offsetHeight;
      if (el.closest('#tabs')) bottom = h - r.top + 22;
      else if (h - r.bottom >= size + nav) bottom = nav + 14;
      else if (h - r.bottom < size && r.top >= size) { top = 8; bottom = 'auto'; }
    }
    panel.style.top = top === 'auto' ? 'auto' : top + 'px';
    panel.style.bottom = bottom === 'auto' ? 'auto' : bottom + 'px';
  }

  /* Deixa o elemento logo abaixo do topo, para sobrar espaço para o balão. */
  function reveal() {
    const el = $(step().sel);
    if (!el || el.closest('#tabs')) return;
    if (el.closest('#topbar')) { window.scrollTo(0, 0); return; }
    const bar = $('#topbar'), covered = getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0;
    window.scrollBy(0, el.getBoundingClientRect().top - covered - 12);
  }

  function show(n) {
    index = Math.max(0, Math.min(STEPS.length - 1, n));
    write('active', index);
    api.go(step().view, step().part);
    draw();
    reveal();
    place();
  }

  function start(from = 0) {
    active = true;
    document.body.classList.add('touring');
    $('#tour').hidden = false;
    clearInterval(timer);
    timer = setInterval(place, 120);
    show(from);
  }

  function end(status) {
    if (!active) return;
    active = false;
    clearInterval(timer);
    document.body.classList.remove('touring');
    $('#tour').hidden = true;
    write(status);
    api.ended(status);
  }

  const next = () => (index === STEPS.length - 1 ? end('done') : show(index + 1));
  const prev = () => { if (index) show(index - 1); };

  /* Chamado depois que o jogo tratou um toque: avança as etapas práticas. */
  function touched(el) {
    if (!active) return;
    if (step().action && el.matches(step().sel)) next();
    else if (index === STEPS.length - 1 && el.matches('.menu-tiles .tile')) end('done');
  }

  function init(hooks) {
    api = hooks;
    /* Durante uma etapa, só o elemento destacado responde; o tutorial pode ser pulado a qualquer momento. */
    document.addEventListener('click', ev => {
      if (!active) return;
      const own = ev.target.closest('[data-tour-act]');
      if (own) {
        ev.stopPropagation();
        ({ next, prev, skip: () => end('skipped') })[own.dataset.tourAct]();
        return;
      }
      if (ev.target.closest('#modal, #tour')) return;
      const el = $(step().sel);
      if (!el || el.contains(ev.target)) return;
      ev.stopPropagation();
      ev.preventDefault();
      const panel = $('#tour .panel');
      panel.classList.remove('nudge'); void panel.offsetWidth; panel.classList.add('nudge');
    }, true);
    window.addEventListener('scroll', place, { passive: true });
    window.addEventListener('resize', () => { if (active) { reveal(); place(); } });
  }

  return Object.freeze({
    init, start, read, write, touched, prev, total: STEPS.length,
    get active() { return active; },
    get index() { return index; }
  });
})();
