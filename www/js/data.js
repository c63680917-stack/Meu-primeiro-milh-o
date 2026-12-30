'use strict';
/* Conteúdo do jogo. Para expandir, basta acrescentar itens nas listas abaixo. */
const DATA = {
  version: 1,
  startMoney: 100,
  secondsPerDay: 2.5,

  /* pay = pagamento por turno; level = nível profissional mínimo */
  jobs: [
    { id: 'panfleto', icon: 'flyer', name: 'Entregador de panfletos', pay: 30, energy: 18, xp: 10, level: 1 },
    { id: 'lavador', icon: 'bucket', name: 'Lavador de carros', pay: 45, energy: 24, xp: 14, level: 1 },
    { id: 'atendente', icon: 'burger', name: 'Atendente de lanchonete', pay: 75, energy: 24, xp: 18, level: 2 },
    { id: 'recepcionista', icon: 'hotel', name: 'Recepcionista de hotel', pay: 95, energy: 30, xp: 20, level: 2 },
    { id: 'vendedor', icon: 'bag', name: 'Vendedor de loja', pay: 130, energy: 24, xp: 24, level: 3 },
    { id: 'motorista', icon: 'taxi', name: 'Motorista de aplicativo', pay: 260, energy: 28, xp: 32, level: 3, needsCar: true },
    { id: 'tecnico', icon: 'wrench', name: 'Técnico especializado', pay: 320, energy: 26, xp: 40, level: 5, course: 'tecnico' },
    { id: 'analista', icon: 'laptop', name: 'Analista administrativo', pay: 650, energy: 26, xp: 55, level: 7, course: 'faculdade' },
    { id: 'programador', icon: 'chip', name: 'Desenvolvedor de sistemas', pay: 1100, energy: 26, xp: 65, level: 8, course: 'tecnologia' },
    { id: 'gerente', icon: 'clipboard', name: 'Gerente comercial', pay: 1400, energy: 28, xp: 75, level: 9, course: 'faculdade' },
    { id: 'engenheiro', icon: 'factory', name: 'Engenheiro de projetos', pay: 2800, energy: 28, xp: 92, level: 11, course: 'engenharia' },
    { id: 'diretor', icon: 'tie', name: 'Diretor executivo', pay: 4500, energy: 30, xp: 110, level: 12, course: 'mba' },
    { id: 'financista', icon: 'fund', name: 'Gestor de investimentos', pay: 9000, energy: 30, xp: 135, level: 14, course: 'financas' },
    { id: 'consultor', icon: 'globe', name: 'Consultor internacional', pay: 15000, energy: 32, xp: 160, level: 16, course: 'mba' },
    { id: 'presidente', icon: 'crown', name: 'Presidente de grupo', pay: 42000, energy: 34, xp: 220, level: 20, course: 'governanca' },
    { id: 'conselheiro', icon: 'diamond', name: 'Conselheiro global', pay: 80000, energy: 30, xp: 260, level: 26, course: 'governanca' }
  ],
  ranks: [
    { name: 'Iniciante', shifts: 0, mult: 1 }, { name: 'Pleno', shifts: 10, mult: 1.25 },
    { name: 'Sênior', shifts: 30, mult: 1.6 }, { name: 'Especialista', shifts: 70, mult: 2.1 }
  ],
  courses: [
    { id: 'tecnico', name: 'Curso técnico', cost: 1500, xp: 150, desc: 'Libera Técnico especializado' },
    { id: 'faculdade', name: 'Faculdade de Administração', cost: 15000, xp: 500, desc: 'Libera Analista e Gerente' },
    { id: 'mba', name: 'MBA em Negócios', cost: 120000, xp: 1500, desc: 'Libera Diretor e Consultor. +5% de receita nas empresas' },
    { id: 'tecnologia', name: 'Formação em Tecnologia', cost: 45000, xp: 700, desc: 'Libera Desenvolvedor e Empresa de tecnologia. Custos fixos 2% menores' },
    { id: 'engenharia', name: 'Engenharia de Produção', cost: 250000, xp: 1400, requires: 'tecnico', desc: 'Libera Engenheiro e Usina. Melhorias de empresa 8% mais baratas' },
    { id: 'financas', name: 'Especialização em Finanças', cost: 600000, xp: 2000, requires: 'faculdade', desc: 'Libera Gestor de investimentos. Fim da taxa de 0,5% nas aplicações' },
    { id: 'logistica', name: 'Gestão de Logística', cost: 3000000, xp: 3000, requires: 'mba', desc: 'Libera Centro logístico e Companhia aérea. +3% nas empresas avançadas' },
    { id: 'governanca', name: 'Governança Corporativa', cost: 20000000, xp: 6000, requires: 'mba', desc: 'Libera Presidente, Conselheiro e Usina. Concorrentes pesam 30% menos' }
  ],

  /* payback = dias para recuperar o investimento com 2 funcionários medianos */
  businesses: [
    { id: 'barraca', icon: 'candy', name: 'Barraca de doces', cost: 250, payback: 20, focus: 'atendimento' },
    { id: 'loja', icon: 'shop', name: 'Loja', cost: 4000, payback: 43, focus: 'vendas' },
    { id: 'lanchonete', icon: 'sandwich', name: 'Lanchonete', cost: 16000, payback: 65, focus: 'atendimento' },
    { id: 'oficina', icon: 'garage', name: 'Oficina mecânica', cost: 50000, payback: 88, focus: 'tecnica' },
    { id: 'academia', icon: 'dumbbell', name: 'Academia', cost: 150000, payback: 111, focus: 'atendimento' },
    { id: 'restaurante', icon: 'cloche', name: 'Restaurante', cost: 420000, payback: 135, focus: 'atendimento' },
    { id: 'supermercado', icon: 'cart', name: 'Supermercado', cost: 1600000, payback: 169, focus: 'vendas' },
    { id: 'concessionaria', icon: 'dealer', name: 'Concessionária', cost: 7000000, payback: 202, focus: 'vendas' },
    { id: 'hotel', icon: 'hotel', name: 'Rede hoteleira', cost: 35000000, payback: 236, focus: 'atendimento' },
    { id: 'industria', icon: 'factory', name: 'Complexo industrial', cost: 160000000, payback: 270, focus: 'tecnica' },
    /* avançadas: exigem curso, uma empresa anterior melhorada e gerentes */
    { id: 'logistica', icon: 'truck', name: 'Centro logístico', cost: 600000000, payback: 300, focus: 'tecnica', advanced: true, courses: ['logistica'], after: ['industria', 4], managers: 1 },
    { id: 'tecnologia', icon: 'chip', name: 'Empresa de tecnologia', cost: 2500000000, payback: 330, focus: 'tecnica', advanced: true, courses: ['tecnologia'], after: ['logistica', 3], managers: 2 },
    { id: 'aerea', icon: 'plane', name: 'Companhia aérea', cost: 10000000000, payback: 360, focus: 'atendimento', advanced: true, courses: ['logistica'], after: ['tecnologia', 3], managers: 3 },
    { id: 'usina', icon: 'power', name: 'Usina de energia', cost: 40000000000, payback: 400, focus: 'gestao', advanced: true, courses: ['engenharia', 'governanca'], after: ['aerea', 3], managers: 4 }
  ],
  maxLevel: 10,
  maxUnits: 20,

  roles: [
    { id: 'atendente', name: 'Atendente', desc: 'Produtividade padrão' },
    { id: 'vendedor', name: 'Vendedor', desc: '+2% de receita extra' },
    { id: 'tecnico', name: 'Técnico', desc: 'Reduz custos fixos em 3%' },
    { id: 'gerente', name: 'Gerente', desc: 'Reduz prejuízos de eventos pela metade' }
  ],
  /* Funcionários: personalidade, habilidades por área, níveis de carreira e cargos especiais */
  attrs: [
    { id: 'vendas', name: 'Vendas' }, { id: 'atendimento', name: 'Atendimento' },
    { id: 'tecnica', name: 'Técnica' }, { id: 'gestao', name: 'Gestão' }
  ],
  /* prod = produtividade; sales = receita; cost = custos fixos; wage = salário; xp = experiência; decay = queda de moral */
  traits: [
    { id: 'dedicado', name: 'Dedicado', desc: '+4% de produtividade, salário 6% maior', prod: 0.04, wage: 1.06 },
    { id: 'comunicativo', name: 'Comunicativo', desc: '+2% de receita', sales: 0.02 },
    { id: 'detalhista', name: 'Detalhista', desc: 'Custos fixos 1,5% menores', cost: 0.015 },
    { id: 'ambicioso', name: 'Ambicioso', desc: 'Ganha experiência 50% mais rápido, perde moral 2x', xp: 1.5, decay: 2 },
    { id: 'tranquilo', name: 'Tranquilo', desc: 'Perde moral bem mais devagar', decay: 0.3 },
    { id: 'criativo', name: 'Criativo', desc: 'Reduz o efeito dos concorrentes em 10%', rival: 0.1 },
    { id: 'economico', name: 'Econômico', desc: 'Salário 8% menor, produtividade 1% menor', prod: -0.01, wage: 0.92 }
  ],
  grades: [
    { name: 'Júnior', days: 0, skill: 1 }, { name: 'Pleno', days: 30, skill: 2 },
    { name: 'Sênior', days: 90, skill: 3 }, { name: 'Especialista', days: 200, skill: 4 }
  ],
  /* cargos especiais: um de cada por empresa; exigem nível de carreira e habilidade */
  posts: [
    { id: 'gerente', name: 'Gerente', attr: 'gestao', min: 2, grade: 2, raise: 1.25, desc: 'Administra: segura a moral, reduz prejuízos, contrata e decide sozinho se você ligar' },
    { id: 'vendas', name: 'Chefe de vendas', attr: 'vendas', min: 3, grade: 1, raise: 1.15, desc: '+2% de receita por ponto de Vendas' },
    { id: 'tecnico', name: 'Chefe técnico', attr: 'tecnica', min: 3, grade: 1, raise: 1.15, desc: 'Custos fixos 2% menores por ponto de Técnica' },
    { id: 'pessoas', name: 'Coordenador de equipe', attr: 'atendimento', min: 3, grade: 1, raise: 1.12, desc: 'A equipe não perde moral e os treinos ficam 15% mais baratos' }
  ],
  /* Efeitos temporários: onde agem e quais multiplicadores existem */
  effects: {
    'Viralizou': { on: 'revenue', mults: [1.5, 1.25, 1.6, 1.4] },
    'Economia aquecida': { on: 'revenue', mults: [1.2, 1.3, 1.15] },
    'Crise econômica': { on: 'revenue', mults: [0.82, 0.91, 0.92, 0.86] },
    'Vendas em queda': { on: 'revenue', mults: [0.8, 0.9, 0.93] },
    'Alta de custos': { on: 'cost', mults: [1.25, 1.06, 0.9] }
  },
  rivalNames: ['Rede Estrela', 'Grupo Cometa', 'Casa Horizonte', 'Ponto Máximo', 'União Popular', 'Nova Era', 'Praça Central', 'Bom Preço'],
  prices: [
    { id: 'baixo', name: 'Preço baixo', desc: '7% menos receita; o concorrente pesa só 35%' },
    { id: 'normal', name: 'Preço normal', desc: 'Sem bônus nem risco extra' },
    { id: 'alto', name: 'Preço premium', desc: '+7% se a empresa tiver nível 3 e equipe boa (senão -5%); o concorrente pesa 60% a mais' }
  ],

  /*
   * Situações com escolha. scope define a base dos valores: biz = receita diária da empresa; global = de todas;
   * property = aluguel diário; money = 5% do patrimônio; rival = empresas disputadas.
   * cost/now = vezes a base; effect = [rótulo, multiplicador, dias]; later = [dias, chance, se der certo, se der errado].
   * def = usada se o prazo acabar (sempre sem custo); adm = preferida por um gerente.
   */
  situations: {
    energia: { scope: 'global', title: 'Conta de energia disparou', text: 'A tarifa subiu e pesa em todas as empresas.', options: [
      { id: 'painel', label: 'Instalar economizadores', cost: 2.5, effect: ['Alta de custos', 1.06, 30], adm: true },
      { id: 'horario', label: 'Reduzir horário', effect: ['Vendas em queda', 0.93, 30] },
      { id: 'pagar', label: 'Pagar a conta mais cara', effect: ['Alta de custos', 1.25, 30], def: true }] },
    recessao: { scope: 'global', title: 'Recessão à vista', text: 'Os clientes estão cortando gastos.', options: [
      { id: 'campanha', label: 'Campanha nacional', cost: 1.2, effect: ['Crise econômica', 0.92, 20], adm: true },
      { id: 'enxugar', label: 'Cortar despesas', effect: ['Alta de custos', 0.9, 20], effect2: ['Crise econômica', 0.86, 20] },
      { id: 'esperar', label: 'Esperar passar', effect: ['Crise econômica', 0.82, 20], def: true }] },
    aquecida: { scope: 'global', title: 'Economia aquecida', text: 'O consumo está em alta.', options: [
      { id: 'expandir', label: 'Reforçar estoques', cost: 2, effect: ['Economia aquecida', 1.3, 20] },
      { id: 'aproveitar', label: 'Aproveitar como está', effect: ['Economia aquecida', 1.15, 20], def: true, adm: true }] },
    fornecedor: { scope: 'biz', title: 'Fornecedor reajustou', text: 'O principal fornecedor subiu os preços.', options: [
      { id: 'contrato', label: 'Fechar contrato anual', cost: 0.8, adm: true },
      { id: 'barato', label: 'Trocar por um mais barato', later: [8, 0.65, 1, -3] },
      { id: 'repassar', label: 'Repassar ao preço', effect: ['Vendas em queda', 0.9, 15], def: true }] },
    equipamento: { scope: 'biz', title: 'Máquina parada', text: 'Um equipamento essencial falhou.', options: [
      { id: 'trocar', label: 'Comprar um novo', cost: 1.5, adm: true },
      { id: 'consertar', label: 'Conserto rápido', cost: 0.8, later: [10, 0.6, 0, -2] },
      { id: 'sem', label: 'Trabalhar sem ele', effect: ['Vendas em queda', 0.8, 12], def: true }] },
    fiscalizacao: { scope: 'biz', title: 'Fiscalização', text: 'Os fiscais encontraram uma irregularidade.', options: [
      { id: 'pagar', label: 'Pagar a multa', cost: 1.1, adm: true },
      { id: 'recorrer', label: 'Recorrer', cost: 0.3, later: [15, 0.55, 0, -2] },
      { id: 'adiar', label: 'Adiar o pagamento', later: [20, 0, 0, -1.8], def: true }] },
    motivacao: { scope: 'biz', staff: true, title: 'Equipe desmotivada', text: 'O clima na equipe piorou.', options: [
      { id: 'bonus', label: 'Pagar um bônus', cost: 0.5, morale: 100, adm: true },
      { id: 'conversa', label: 'Fazer uma reunião', morale: 80 },
      { id: 'ignorar', label: 'Deixar para lá', morale: 55, def: true }] },
    viral: { scope: 'biz', title: 'Sua empresa viralizou', text: 'Um vídeo trouxe uma multidão de curiosos.', options: [
      { id: 'estoque', label: 'Investir em estoque', cost: 2, effect: ['Viralizou', 1.6, 15] },
      { id: 'premium', label: 'Subir preços na onda', effect: ['Viralizou', 1.4, 8] },
      { id: 'normal', label: 'Atender como der', effect: ['Viralizou', 1.25, 15], def: true, adm: true }] },
    pedido: { scope: 'biz', title: 'Pedido grande', text: 'Um cliente quer uma encomenda fora do comum.', options: [
      { id: 'aceitar', label: 'Aceitar e produzir', cost: 1.5, later: [10, 0.85, 4.5, 1] },
      { id: 'parceria', label: 'Repassar a um parceiro', now: 1.2, adm: true },
      { id: 'recusar', label: 'Recusar', def: true }] },
    inquilino: { scope: 'property', title: 'Inquilino de saída', text: 'O inquilino avisou que vai embora.', options: [
      { id: 'anunciar', label: 'Anunciar e pintar', cost: 6, vacant: 3 },
      { id: 'desconto', label: 'Oferecer desconto para ficar', cost: 9 },
      { id: 'esperar', label: 'Esperar um novo', vacant: 18, def: true }] },
    cooperativa: { scope: 'money', title: 'Cota em cooperativa', text: 'Uma cooperativa sólida abriu vagas.', options: [
      { id: 'entrar', label: 'Comprar a cota', cost: 1, later: [30, 0.8, 1.18, 0.9] },
      { id: 'recusar', label: 'Deixar passar', def: true }] },
    startup: { scope: 'money', title: 'Aposta em startup', text: 'Uma empresa nova busca sócios. Pode multiplicar ou quase sumir.', options: [
      { id: 'tudo', label: 'Investir', cost: 1, later: [40, 0.35, 2.6, 0.2] },
      { id: 'metade', label: 'Investir metade', cost: 0.5, later: [40, 0.35, 1.3, 0.1] },
      { id: 'recusar', label: 'Ficar de fora', def: true }] },
    leilao: { scope: 'money', title: 'Leilão de estoque', text: 'Um lote barato pode ser revendido com lucro.', options: [
      { id: 'arrematar', label: 'Arrematar o lote', cost: 1, later: [12, 0.7, 1.3, 0.85] },
      { id: 'recusar', label: 'Não participar', def: true }] },
    concorrente: { scope: 'rival', title: 'Concorrente na área', text: 'Um concorrente abriu perto e disputa seus clientes.', options: [
      { id: 'campanha', label: 'Lançar campanha', cost: 2, rival: -0.07, adm: true },
      { id: 'preco', label: 'Baixar os preços', price: 'baixo' },
      { id: 'observar', label: 'Observar', def: true }] }
  },
  /* Categorias do resumo mensal do banco */
  ledger: {
    trabalho: 'Trabalho', receitas: 'Empresas e aluguéis', premios: 'Prêmios', investimentos: 'Investimentos',
    poupanca: 'Poupança', emprestimos: 'Empréstimos', bens: 'Compra, venda e melhoria de bens', decisoes: 'Decisões e campanhas',
    salarios: 'Salários', custos: 'Custos fixos, impostos e manutenção', equipe: 'Contratações, treinos e rescisões',
    cursos: 'Cursos', juros: 'Juros do cheque especial', outros: 'Outros'
  },
  firstNames: ['Ana', 'Bruno', 'Carla', 'Diego', 'Elaine', 'Fábio', 'Gabriela', 'Heitor', 'Isabela', 'João', 'Karina', 'Lucas', 'Marina', 'Nicolas', 'Olívia', 'Paulo', 'Rafaela', 'Sérgio', 'Tainá', 'Vitor'],
  lastNames: ['Silva', 'Souza', 'Oliveira', 'Santos', 'Pereira', 'Lima', 'Costa', 'Almeida', 'Rocha', 'Ribeiro', 'Carvalho', 'Gomes'],

  /* rent e tax são por dia, como fração do valor; drift = valorização média mensal */
  properties: [
    { id: 'terreno', icon: 'land', name: 'Terreno', cost: 18000, rent: 0, tax: 0.00005, drift: 0.018, vol: 0.02 },
    { id: 'kitnet', icon: 'bed', name: 'Kitnet', cost: 45000, rent: 0.0009, tax: 0.0001, drift: 0.004, vol: 0.01 },
    { id: 'casa', icon: 'house', name: 'Casa', cost: 180000, rent: 0.00085, tax: 0.0001, drift: 0.005, vol: 0.012 },
    { id: 'apartamento', icon: 'apartment', name: 'Apartamento', cost: 450000, rent: 0.00088, tax: 0.00012, drift: 0.006, vol: 0.012 },
    { id: 'mansao', icon: 'mansion', name: 'Casa de alto padrão', cost: 2200000, rent: 0.00085, tax: 0.00012, drift: 0.008, vol: 0.02 },
    { id: 'comercial', icon: 'office', name: 'Prédio comercial', cost: 9000000, rent: 0.001, tax: 0.00014, drift: 0.006, vol: 0.018 },
    { id: 'torre', icon: 'tower', name: 'Torre empresarial', cost: 60000000, rent: 0.00105, tax: 0.00015, drift: 0.007, vol: 0.02 }
  ],

  /* dep = desvalorização mensal; upkeep = manutenção diária */
  vehicles: [
    { id: 'moto', icon: 'moto', name: 'Moto 160', type: 'Popular', cost: 14000, upkeep: 6, dep: 0.01, bonus: 0.005 },
    { id: 'hatch', icon: 'hatch', name: 'Hatch 1.0', type: 'Popular', cost: 65000, upkeep: 22, dep: 0.01, bonus: 0.01 },
    { id: 'sedan', icon: 'sedan', name: 'Sedã Executivo', type: 'Sedã', cost: 140000, upkeep: 45, dep: 0.011, bonus: 0.015 },
    { id: 'suv', icon: 'suv', name: 'SUV Premium', type: 'SUV', cost: 290000, upkeep: 90, dep: 0.009, bonus: 0.025 },
    { id: 'esportivo', icon: 'sport', name: 'Esportivo GT', type: 'Esportivo', cost: 1200000, upkeep: 420, dep: 0.007, bonus: 0.04 },
    { id: 'hiper', icon: 'hyper', name: 'Superesportivo', type: 'Esportivo', cost: 9000000, upkeep: 2600, dep: 0.003, bonus: 0.06 }
  ],

  /* drift e vol diários (ações e fundos); rate diária (renda fixa); div = dividendo mensal */
  assets: [
    { id: 'tesouro', kind: 'fixa', name: 'Tesouro Fictício', risk: 'Muito baixo', price: 100, rate: 0.00032 },
    { id: 'cdb', kind: 'fixa', name: 'CDB Banco Aurora', risk: 'Baixo', price: 100, rate: 0.00042 },
    { id: 'LOGF', kind: 'fii', name: 'Fundo Galpões Brasil', risk: 'Médio', price: 95, drift: 0.0001, vol: 0.008, div: 0.009 },
    { id: 'SHOP', kind: 'fii', name: 'Fundo Shoppings Sol', risk: 'Médio', price: 110, drift: 0.0002, vol: 0.012, div: 0.0085 },
    { id: 'ENRG', kind: 'acao', name: 'Energia Horizonte', risk: 'Médio', price: 32, drift: 0.0005, vol: 0.012 },
    { id: 'AGRO', kind: 'acao', name: 'Agro Cerrado', risk: 'Médio', price: 48, drift: 0.0006, vol: 0.018 },
    { id: 'TECH', kind: 'acao', name: 'TechNova', risk: 'Alto', price: 75, drift: 0.0009, vol: 0.032 },
    { id: 'FOGU', kind: 'acao', name: 'Foguetes do Sul', risk: 'Muito alto', price: 12, drift: 0.0008, vol: 0.06 }
  ],

  loans: [
    { id: 'micro', name: 'Microcrédito', max: 2000, rate: 0.0016, days: 60 },
    { id: 'pessoal', name: 'Empréstimo pessoal', max: 50000, rate: 0.0014, days: 120 },
    { id: 'empresarial', name: 'Crédito empresarial', max: 1000000, rate: 0.0011, days: 240 },
    { id: 'corporativo', name: 'Crédito corporativo', max: 100000000, rate: 0.0009, days: 360 }
  ],

  achievements: [
    { id: 'emprego', icon: 'briefcase', name: 'Primeiro emprego', reward: 20, test: g => g.stats.shifts > 0 },
    { id: 'negocio', icon: 'store', name: 'Primeiro negócio', reward: 100, test: g => g.businesses.length > 0 },
    { id: 'func', icon: 'people', name: 'Primeira contratação', reward: 150, test: g => g.stats.hired > 0 },
    { id: 'k10', icon: 'cash', name: 'R$ 10 mil', reward: 500, test: (g, w) => w >= 1e4 },
    { id: 'k100', icon: 'moneybag', name: 'R$ 100 mil', reward: 3000, test: (g, w) => w >= 1e5 },
    { id: 'imovel', icon: 'house', name: 'Primeiro imóvel', reward: 1000, test: g => g.properties.length > 0 },
    { id: 'carro', icon: 'hatch', name: 'Primeiro veículo', reward: 500, test: g => g.vehicles.length > 0 },
    { id: 'm1', icon: 'medal', name: 'Primeiro milhão', reward: 20000, test: (g, w) => w >= 1e6 },
    { id: 'rede', icon: 'network', name: 'Rede com 5 unidades', reward: 10000, test: g => DATA.businesses.some(t => g.businesses.filter(b => b.type === t.id).length >= 5) },
    { id: 'm10', icon: 'diamond', name: 'Dez milhões', reward: 100000, test: (g, w) => w >= 1e7 },
    { id: 'm100', icon: 'crown', name: 'Cem milhões', reward: 1000000, test: (g, w) => w >= 1e8 },
    { id: 'b1', icon: 'rocket', name: 'Primeiro bilhão', reward: 10000000, test: (g, w) => w >= 1e9 },
    { id: 'b10', icon: 'crown', name: 'Dez bilhões', reward: 50000000, test: (g, w) => w >= 1e10 },
    { id: 'rede20', icon: 'network', name: 'Grupo com 20 empresas', reward: 10000, test: g => g.businesses.length >= 20 },
    { id: 'rede50', icon: 'network', name: 'Império com 50 empresas', reward: 200000, test: g => g.businesses.length >= 50 },
    { id: 'contrata30', icon: 'people', name: '30 pessoas na equipe', reward: 5000, test: g => g.businesses.reduce((n, b) => n + b.staff.length, 0) >= 30 },
    { id: 'promocao', icon: 'star', name: 'Primeira promoção da equipe', reward: 500, test: g => g.stats.promoted >= 1 },
    { id: 'promocao25', icon: 'star', name: '25 promoções na equipe', reward: 20000, test: g => g.stats.promoted >= 25 },
    { id: 'gerentes5', icon: 'tie', name: 'Cinco gerentes', reward: 30000, test: g => g.businesses.filter(b => b.staff.some(s => s.post === 'gerente')).length >= 5 },
    { id: 'alto', icon: 'rocket', name: 'Primeira empresa avançada', reward: 5000000, test: g => g.businesses.some(b => DATA.businesses.find(t => t.id === b.type).advanced) },
    { id: 'alto4', icon: 'diamond', name: 'As quatro avançadas', reward: 200000000, test: g => DATA.businesses.every(t => !t.advanced || g.businesses.some(b => b.type === t.id)) },
    { id: 'topo', icon: 'medal', name: 'Empresa no nível máximo', reward: 3000, test: g => g.businesses.some(b => b.level >= DATA.maxLevel) },
    { id: 'decisoes', icon: 'bulb', name: '25 decisões tomadas', reward: 5000, test: g => g.stats.decisions >= 25 },
    { id: 'cursos', icon: 'cap', name: 'Todas as formações', reward: 2000000, test: g => g.courses.length >= DATA.courses.length }
  ]
};
