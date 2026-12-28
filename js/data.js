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
    { id: 'vendedor', icon: 'bag', name: 'Vendedor de loja', pay: 130, energy: 24, xp: 24, level: 3 },
    { id: 'motorista', icon: 'taxi', name: 'Motorista de aplicativo', pay: 260, energy: 28, xp: 32, level: 3, needsCar: true },
    { id: 'tecnico', icon: 'wrench', name: 'Técnico especializado', pay: 320, energy: 26, xp: 40, level: 5, course: 'tecnico' },
    { id: 'analista', icon: 'laptop', name: 'Analista administrativo', pay: 650, energy: 26, xp: 55, level: 7, course: 'faculdade' },
    { id: 'gerente', icon: 'clipboard', name: 'Gerente comercial', pay: 1400, energy: 28, xp: 75, level: 9, course: 'faculdade' },
    { id: 'diretor', icon: 'tie', name: 'Diretor executivo', pay: 4500, energy: 30, xp: 110, level: 12, course: 'mba' },
    { id: 'consultor', icon: 'globe', name: 'Consultor internacional', pay: 15000, energy: 32, xp: 160, level: 16, course: 'mba' }
  ],
  ranks: [
    { name: 'Iniciante', shifts: 0, mult: 1 }, { name: 'Pleno', shifts: 10, mult: 1.25 },
    { name: 'Sênior', shifts: 30, mult: 1.6 }, { name: 'Especialista', shifts: 70, mult: 2.1 }
  ],
  courses: [
    { id: 'tecnico', name: 'Curso técnico', cost: 1500, xp: 150, desc: 'Libera Técnico especializado' },
    { id: 'faculdade', name: 'Faculdade de Administração', cost: 15000, xp: 500, desc: 'Libera Analista e Gerente' },
    { id: 'mba', name: 'MBA em Negócios', cost: 120000, xp: 1500, desc: 'Libera Diretor e Consultor. +5% de receita nas empresas' }
  ],

  /* payback = dias para recuperar o investimento com 2 funcionários medianos */
  businesses: [
    { id: 'barraca', icon: 'candy', name: 'Barraca de doces', cost: 250, payback: 20 },
    { id: 'loja', icon: 'shop', name: 'Loja', cost: 4000, payback: 43 },
    { id: 'lanchonete', icon: 'sandwich', name: 'Lanchonete', cost: 16000, payback: 65 },
    { id: 'oficina', icon: 'garage', name: 'Oficina mecânica', cost: 50000, payback: 88 },
    { id: 'academia', icon: 'dumbbell', name: 'Academia', cost: 150000, payback: 111 },
    { id: 'restaurante', icon: 'cloche', name: 'Restaurante', cost: 420000, payback: 135 },
    { id: 'supermercado', icon: 'cart', name: 'Supermercado', cost: 1600000, payback: 169 },
    { id: 'concessionaria', icon: 'dealer', name: 'Concessionária', cost: 7000000, payback: 202 },
    { id: 'hotel', icon: 'hotel', name: 'Rede hoteleira', cost: 35000000, payback: 236 },
    { id: 'industria', icon: 'factory', name: 'Complexo industrial', cost: 160000000, payback: 270 }
  ],
  maxLevel: 10,
  maxUnits: 20,

  roles: [
    { id: 'atendente', name: 'Atendente', desc: 'Produtividade padrão' },
    { id: 'vendedor', name: 'Vendedor', desc: '+2% de receita extra' },
    { id: 'tecnico', name: 'Técnico', desc: 'Reduz custos fixos em 3%' },
    { id: 'gerente', name: 'Gerente', desc: 'Reduz prejuízos de eventos pela metade' }
  ],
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
    { id: 'b1', icon: 'rocket', name: 'Primeiro bilhão', reward: 10000000, test: (g, w) => w >= 1e9 }
  ]
};
