"""Partida real na versão de produção: começa com R$ 100 e só usa a tela (cliques e digitação).
Nenhum saldo ou salvamento é injetado. O relógio simulado do Playwright apenas adianta o tempo.
Uso: npm run build && python3 tests/partida_real.py [dist/index.html]"""
import json, pathlib, re, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
ARQUIVO = (ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html')).resolve()
KEY = 'meuPrimeiroMilhao.save.v2'
resultados, erros, rede = [], [], []

def anotar(nome, ok, detalhe=''):
    resultados.append((nome, bool(ok), detalhe))
    print(('OK    ' if ok else 'FALHA ') + nome + (f'  [{detalhe}]' if detalhe else ''), flush=True)

with sync_playwright() as p:
    nav = p.chromium.launch()
    ctx = nav.new_context(viewport={'width': 360, 'height': 780}, has_touch=True, locale='pt-BR', accept_downloads=True)
    pg = ctx.new_page()
    pg.set_default_timeout(4000)
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
    pg.on('request', lambda r: rede.append(r.url) if not r.url.startswith(('file:', 'data:')) else None)
    pg.clock.install()
    ctx.set_offline(True)
    pg.goto(ARQUIVO.as_uri())

    estado = lambda: json.loads(json.loads(pg.evaluate(f'localStorage.getItem("{KEY}")'))['data'])
    def passar(ms):
        pg.clock.run_for(ms)
    def dia():
        return int(re.search(r'dia (\d+)', pg.inner_text('#date')).group(1))
    def salvar():
        mais('settings'); pg.click('[data-act="save"]'); return estado()
    def aba(v):
        pg.click(f'#tabs [data-view="{v}"]')
    def sub(a, b):
        pg.click(f'[data-act="sub"][data-args="{a},{b}"]')
    def ir(a, b):
        aba(a); sub(a, b)
    def mais(pagina):
        aba('more')
        if pg.locator('.back').count():
            pg.click('.back')
        sub('more', pagina)
    def tocar(acao, args=None, n=0):
        """Clica como um jogador: só se o botão existe e está habilitado."""
        sel = f'[data-act="{acao}"]' + (f'[data-args="{args}"]' if args is not None else '')
        alvo = pg.locator(sel).nth(n)
        if not alvo.count() or not alvo.is_enabled():
            return False
        alvo.click()
        return True
    def modal(texto):
        pg.click(f'#modal button >> text="{texto}"')

    modal('Pular tutorial')
    s = estado()
    anotar('Jogo novo começa com R$ 100 e nenhuma empresa', s['money'] == 100 and not s['businesses'], f"saldo {s['money']}")

    # ---------- Tempo: pausa, 1x, 2x, 5x ----------
    for vel, esperado in [(0, 0), (1, 10), (2, 20), (5, 50)]:
        pg.click(f'[data-speed="{vel}"]')
        antes = dia(); passar(25000); andou = dia() - antes
        anotar(f'Tempo em {vel}x: 25 s = {esperado} dias' if vel else 'Pausa: o tempo não passa', abs(andou - esperado) <= (1 if vel else 0), f'{andou} dias')
    pg.click('[data-speed="0"]')

    # ---------- Empregos, salários e energia ----------
    ir('work', 'jobs')
    s = salvar(); ir('work', 'jobs')
    antes = s['money']
    tocar('work', 'panfleto')
    s2 = salvar(); ir('work', 'jobs')
    anotar('Turno de panfletos paga R$ 30 e gasta 18 de energia', s2['money'] - antes >= 30 and s['energy'] - s2['energy'] == 18, f"+{s2['money'] - antes:.2f}, energia {s['energy']}->{s2['energy']}")
    n = 0
    while tocar('work', 'lavador') and n < 10:
        n += 1
    anotar('Sem energia o botão de trabalho fica desativado', pg.locator('[data-args="lavador"]').is_disabled() and 'Sem energia' in pg.inner_text('#view'), f'{n} turnos extras')
    pg.click('[data-speed="1"]'); passar(12600); pg.click('[data-speed="0"]')
    anotar('Energia volta com o passar dos dias', pg.locator('[data-args="lavador"]').is_enabled())
    anotar('Empregos acima do nível aparecem bloqueados', pg.locator('[data-args="consultor"]').is_disabled())

    # ---------- Partida: trabalhar e reinvestir até R$ 1 milhão ----------
    ordem_empresas = ['barraca', 'loja', 'lanchonete', 'oficina', 'academia', 'restaurante', 'supermercado']
    marcos = {}
    usados = set()
    pg.click('[data-speed="5"]')

    def trabalhar():
        ir('work', 'jobs')
        for j in ['consultor', 'diretor', 'gerente', 'analista', 'motorista', 'tecnico', 'vendedor', 'atendente', 'lavador', 'panfleto']:
            feito = False
            while tocar('work', j):
                feito = True
                usados.add(j)
            if feito:
                break
        sub('work', 'career')
        for c in ['tecnico', 'faculdade', 'mba']:
            s = estado()
            custo = {'tecnico': 1500, 'faculdade': 15000, 'mba': 120000}[c]
            if c not in s['courses'] and s['money'] > custo * 2.5:
                tocar('study', c)

    def empresas():
        ir('business', 'shop')
        s = estado()
        tipos = [b['type'] for b in s['businesses']]
        for t in ordem_empresas:
            if tipos.count(t) < 1 and tocar('buyBusiness', t):
                marcos.setdefault('empresa:' + t, dia())
                break
        ir('business', 'mine')
        for i in range(pg.locator('[data-act="upgradeBusiness"]').count()):
            tocar('upgradeBusiness', n=i)
        ir('business', 'staff')
        valores = pg.eval_on_selector_all('select option', 'o => o.map(x => x.value)')
        for v in valores:
            pg.select_option('select', v)
            for _ in range(3):
                if not tocar('hire'):
                    break

    ciclo = 0
    while ciclo < 420:
        ciclo += 1
        passar(3000)                        # 6 dias em 5x
        trabalhar()
        if ciclo % 2 == 0:
            empresas()
        s = estado()
        patrimonio = s['history'][-1]['worth']
        for alvo, nome in [(1e3, 'R$ 1 mil'), (1e4, 'R$ 10 mil'), (1e5, 'R$ 100 mil'), (1e6, 'R$ 1 milhão')]:
            if patrimonio >= alvo:
                marcos.setdefault(nome, dia())
        if ciclo % 40 == 0:
            print(f"  ciclo {ciclo}: dia {dia()}, saldo {s['money']:.0f}, patrimônio {patrimonio:.0f}, empresas {len(s['businesses'])}", flush=True)
        if patrimonio >= 1.3e6 and s['money'] >= 6e5:
            break
    pg.click('[data-speed="0"]')
    s = salvar()
    print('marcos:', marcos, 'empregos usados:', sorted(usados), flush=True)
    anotar('Meta: patrimônio de R$ 1 milhão alcançado jogando', 'R$ 1 milhão' in marcos, f"dia {marcos.get('R$ 1 milhão')}, {s['stats']['shifts']} turnos")
    anotar('Compra de empresas', len(s['businesses']) >= 4, f"{len(s['businesses'])} empresas")
    anotar('Contratação de funcionários', s['stats']['hired'] > 0, f"{s['stats']['hired']} contratações")
    anotar('Melhoria de empresas', any(b['level'] > 1 for b in s['businesses']), f"níveis {[b['level'] for b in s['businesses']]}")
    anotar('Promoções e empregos melhores', len(usados) >= 4 and s['shifts'], ', '.join(sorted(usados)))
    anotar('Cursos concluídos com dinheiro do jogo', len(s['courses']) >= 1, ', '.join(s['courses']))
    anotar('Conquistas desbloqueadas', len(s['achievements']) >= 5, f"{len(s['achievements'])} de 12")

    # ---------- Administração: equipe ----------
    ir('business', 'staff')
    pg.click('[data-speed="0"]')
    s = salvar(); ir('business', 'staff')
    primeiro = pg.eval_on_selector_all('select option', 'o => o.map(x => x.value)')[0]
    pg.select_option('select', primeiro)
    treinou = tocar('train')
    anotar('Treinar funcionário', treinou)
    if pg.locator('[data-act="raise"]:enabled').count():
        anotar('Aumento de salário', tocar('raise'))
    s = salvar(); ir('business', 'staff'); pg.select_option('select', primeiro)
    custo_antes = s['stats']['fired']
    tocar('fire'); modal('Demitir')
    anotar('Demitir funcionário (com confirmação)', salvar()['stats']['fired'] == custo_antes + 1)
    ir('business', 'staff')
    nomes = pg.inner_text('#view')
    anotar('Anunciar nova vaga troca os candidatos', tocar('refreshCandidates') and pg.inner_text('#view') != nomes)
    ir('business', 'mine')
    n = len(salvar()['businesses']); ir('business', 'mine')
    tocar('manage'); anotar('Botão Equipe abre a equipe da empresa', pg.locator('select').count() == 1)
    ir('business', 'mine'); tocar('sellBusiness', n=n - 1); modal('Cancelar')
    anotar('Cancelar a venda mantém a empresa', len(salvar()['businesses']) == n)
    ir('business', 'mine'); tocar('sellBusiness', n=n - 1); modal('Vender')
    anotar('Vender empresa', len(salvar()['businesses']) == n - 1)

    # ---------- Imóveis, veículos, investimentos ----------
    ir('wealth', 'property')
    anotar('Comprar imóvel', tocar('buyProperty', 'terreno') and tocar('buyProperty', 'kitnet'))
    anotar('Reformar imóvel', tocar('reformProperty'))
    tocar('sellProperty'); modal('Vender')
    anotar('Vender imóvel', len(salvar()['properties']) == 1)
    ir('wealth', 'vehicle')
    anotar('Comprar veículos', tocar('buyVehicle', 'moto') and tocar('buyVehicle', 'hatch'))
    tocar('sellVehicle'); modal('Vender')
    anotar('Vender veículo', len(salvar()['vehicles']) == 1)
    ir('wealth', 'invest')
    for a in ['tesouro', 'cdb', 'LOGF', 'SHOP', 'ENRG', 'AGRO', 'TECH', 'FOGU']:
        pg.fill(f'#inv-{a}', '1000'); tocar('invest', a)
    s = salvar()
    anotar('Investir nos 8 ativos', len(s['holdings']) == 8, f"{len(s['holdings'])} posições")
    ir('wealth', 'invest')
    tocar('investAll', 'tesouro'); tocar('redeem', 'cdb,0.5'); tocar('redeem', 'FOGU,1')
    s2 = salvar()
    anotar('Aplicar 25%, resgatar metade e resgatar tudo', s2['holdings']['tesouro']['cost'] > 1000 and 400 < s2['holdings']['cdb']['cost'] < 600 and 'FOGU' not in s2['holdings'])

    # ---------- Banco e empréstimos ----------
    ir('wealth', 'bank')
    base = salvar()['savings']; ir('wealth', 'bank')
    pg.fill('#sav', '2000'); tocar('deposit')
    anotar('Depositar R$ 2000', abs(salvar()['savings'] - base - 2000) < 1)
    ir('wealth', 'bank'); pg.fill('#sav', '500'); tocar('withdraw')
    anotar('Sacar R$ 500', abs(salvar()['savings'] - base - 1500) < 1)
    ir('wealth', 'bank'); tocar('depositAll'); s = salvar(); anotar('Depositar tudo', s['money'] < 0.01)
    pg.click('[data-speed="1"]'); passar(5100); pg.click('[data-speed="0"]')
    s2 = salvar(); anotar('Poupança rende juros com o tempo', s2['savings'] > s['savings'])
    ir('wealth', 'bank'); tocar('withdrawAll'); anotar('Sacar tudo', salvar()['savings'] < 0.01)
    ir('wealth', 'bank')
    for f in ['gain', 'loss', 'all']:
        tocar('filter', f)
    anotar('Filtros do extrato', pg.locator('#view .list li').count() > 0)
    ir('wealth', 'bank'); tocar('go', 'more,loans')
    anotar('Atalho do banco para empréstimos', pg.locator('#loan-micro').count() == 1)
    for t in ['micro', 'pessoal']:
        pg.fill(f'#loan-{t}', '1500'); tocar('borrow', t)
    s = salvar(); anotar('Contratar empréstimos', len(s['loans']) == 2)
    pg.click('[data-speed="1"]'); passar(5100); pg.click('[data-speed="0"]')
    s2 = salvar(); anotar('Parcelas descontadas a cada dia', s2['loans'][0]['balance'] < s['loans'][0]['balance'])
    mais('loans'); tocar('repay'); tocar('repay', None, 0)
    s3 = salvar(); anotar('Pagar 25% antecipado', s3['loans'][0]['balance'] < s2['loans'][0]['balance'])
    mais('loans')
    for _ in range(3):
        alvo = pg.locator('[data-act="repay"][data-args$=",1"]:enabled')
        if alvo.count():
            alvo.first.click()
    anotar('Quitar empréstimos', not salvar()['loans'])

    # ---------- Demais telas ----------
    mais('awards'); anotar('Tela Conquistas', 'desbloqueadas' in pg.inner_text('#view'))
    mais('stats')
    for r in [30, 90, 360]:
        tocar('range', str(r))
    anotar('Estatísticas com gráficos em 30/90/360 dias', pg.locator('svg.chart').count() == 3)
    anotar('Partida jogada continua marcada como verificada', 'Verificado' in pg.inner_text('#view'))
    aba('home'); anotar('Início mostra saldo, meta e gráfico', 'saldo disponível' in pg.inner_text('#view').lower() and pg.locator('svg.chart').count() == 1)

    # ---------- Salvar, carregar, exportar, importar, reiniciar ----------
    s = salvar(); pg.click('[data-speed="0"]')
    mais('settings'); pg.click('[data-act="exportSave"]')
    codigo = pg.input_value('#code')
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'])
    modal('Copiar'); passar(200)
    anotar('Exportar gera código e o botão Copiar responde', len(codigo) > 1000 and 'Copi' in pg.inner_text('#toasts') or 'Selecione' in pg.inner_text('#toasts'), f'{len(codigo)} caracteres')
    modal('Fechar')
    ir('wealth', 'property'); tocar('buyProperty', 'terreno')
    mais('settings'); pg.click('[data-act="importSave"]'); pg.fill('#code', codigo); modal('Importar')
    s2 = salvar()
    anotar('Importar o código exportado devolve o mesmo progresso', s2['money'] == s['money'] and len(s2['properties']) == len(s['properties']))
    mais('settings'); pg.click('[data-act="loadSave"]'); modal('Carregar')
    anotar('Carregar último salvamento', salvar()['day'] == s2['day'])
    d = dia()
    pg.reload()
    anotar('Reabrir o jogo offline mostra "Bem-vindo de volta"', 'Bem-vindo de volta' in pg.inner_text('#modal'))
    modal('Continuar')
    anotar('Progresso preservado ao reabrir', dia() == d and abs(estado()['money'] - s2['money']) < 0.01)
    mais('settings'); pg.click('[data-act="askReset"]'); modal('Cancelar')
    anotar('Cancelar o reinício mantém o progresso', estado()['day'] == s2['day'])
    pg.click('[data-act="askReset"]'); modal('Reiniciar')
    anotar('Reiniciar volta a R$ 100', estado()['money'] == 100 and estado()['day'] == 0)

    anotar('Nenhum erro de JavaScript ou de CSP no console', not erros, '; '.join(erros[:3]))
    anotar('Nenhum pedido de rede (funciona offline)', not rede, '; '.join(rede[:3]))
    nav.close()

falhas = [r for r in resultados if not r[1]]
print(f'\n{len(resultados) - len(falhas)} aprovados, {len(falhas)} falhas')
sys.exit(1 if falhas else 0)
