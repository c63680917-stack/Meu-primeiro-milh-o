"""Testa a versão de produção em um navegador: CSP, XSS, salvamento adulterado e as funções do jogo.
Uso: npm run build && python3 tests/navegador.py   (requer playwright para Python)"""
import json, pathlib, subprocess, hashlib, hmac
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SALT = b'meu-primeiro-milhao/progresso/v2'
KEY = 'meuPrimeiroMilhao.save.v2'

def abrir_selo(texto):
    return json.loads(json.loads(texto)['data'])

def selar(estado):
    """Qualquer um que leia o código consegue fazer isto: é o limite de um jogo sem servidor."""
    dados = json.dumps(estado, ensure_ascii=False, separators=(',', ':'))
    return json.dumps({'app': 'meu-primeiro-milhao', 'format': 2, 'data': dados,
                       'seal': hmac.new(SALT, dados.encode(), hashlib.sha256).hexdigest()})

def jogar(navegador, url, largura, altura):
    ctx = navegador.new_context(viewport={'width': largura, 'height': altura}, has_touch=True, offline=True)
    pg = ctx.new_page()
    erros, csp = [], []
    pg.on('pageerror', lambda e: erros.append(str(e)))
    pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
    pg.goto(url)

    estado = lambda: abrir_selo(pg.evaluate(f'localStorage.getItem("{KEY}")'))
    botao = lambda t: pg.click(f'#modal button >> text={t}')
    aba = lambda v: pg.click(f'#tabs [data-view="{v}"]')
    sub = lambda a, b: pg.click(f'[data-act="sub"][data-args="{a},{b}"]')
    def agir(a, args=None, n=0):
        pg.click(f'[data-act="{a}"]' + (f'[data-args="{args}"]' if args else '') + f' >> nth={n}')
    def mais(pagina):
        aba('more')
        if pg.locator('.back').count():
            pg.click('.back')
        sub('more', pagina)
    ajustes = lambda: mais('settings')
    def importar(texto):
        ajustes(); agir('importSave'); pg.fill('#code', texto); botao('Importar')

    botao('Pular tutorial')
    pg.click('[data-speed="0"]')
    assert pg.evaluate('typeof Engine + typeof DATA + typeof Security') == 'undefined' * 3, 'objetos internos expostos'
    aba('work')
    for _ in range(5):
        agir('work', 'panfleto')
    assert estado()['stats']['shifts'] == 5
    aba('business'); sub('business', 'shop'); agir('buyBusiness', 'barraca')
    assert len(estado()['businesses']) == 1

    # dinheiro para exercitar tudo (selado com a chave pública do código, como um trapaceiro faria)
    s = estado(); s['money'] = 5e8
    importar(selar(s))
    assert estado()['money'] >= 5e8

    aba('business'); sub('business', 'staff'); agir('hire'); agir('hire')
    for a in ['train', 'raise']:
        if pg.locator(f'[data-act="{a}"]:enabled').count():
            pg.locator(f'[data-act="{a}"]:enabled').first.click()
    agir('refreshCandidates'); agir('fire'); botao('Demitir')
    assert estado()['stats']['fired'] == 1
    sub('business', 'shop')
    for t in ['loja', 'lanchonete', 'oficina', 'academia', 'restaurante', 'supermercado', 'concessionaria', 'hotel', 'industria', 'loja']:
        agir('buyBusiness', t)
    sub('business', 'mine'); agir('upgradeBusiness'); agir('manage', n=1); pg.select_option('select', index=2)
    sub('business', 'mine'); n = len(estado()['businesses']); agir('sellBusiness', n=2); botao('Vender')
    assert len(estado()['businesses']) == n - 1
    aba('wealth'); sub('wealth', 'property')
    for t in ['terreno', 'kitnet', 'casa', 'apartamento', 'mansao', 'comercial', 'torre']:
        agir('buyProperty', t)
    agir('reformProperty', n=1); agir('sellProperty'); botao('Vender')
    sub('wealth', 'vehicle')
    for t in ['moto', 'hatch', 'sedan', 'suv', 'esportivo', 'hiper']:
        agir('buyVehicle', t)
    agir('sellVehicle'); botao('Vender')
    sub('wealth', 'invest')
    for a in ['tesouro', 'LOGF', 'TECH']:
        pg.fill(f'#inv-{a}', '5000'); agir('invest', a)
    agir('redeem', 'tesouro,0.5'); agir('redeem', 'TECH,1'); agir('investAll', 'FOGU')
    sub('wealth', 'bank'); pg.fill('#sav', '1000'); agir('deposit'); pg.fill('#sav', '100'); agir('withdraw')
    agir('depositAll'); agir('withdrawAll')
    for f in ['gain', 'loss', 'all']:
        agir('filter', f)
    agir('go', 'more,loans'); pg.fill('#loan-pessoal', '10000'); agir('borrow', 'pessoal'); agir('repay'); agir('repay', n=1)
    assert estado()['loans'] == []
    aba('work'); sub('work', 'career'); agir('study', 'faculdade')
    aba('home'); pg.click('[data-speed="5"]'); pg.wait_for_timeout(9000); pg.click('[data-speed="0"]')
    assert estado()['day'] >= 4, 'o tempo não passou'
    assert pg.evaluate('getComputedStyle(document.querySelector(".bar rect")).fill') == 'rgb(247, 184, 42)'
    mais('awards'); mais('stats')
    for r in ['30', '360', '90']:
        agir('range', r)
    assert 'Verificado' in pg.inner_text('#view')

    # exportar, importar e recarregar
    ajustes(); agir('save'); agir('exportSave'); codigo = pg.input_value('#code'); botao('Fechar')
    importar(codigo); assert pg.is_hidden('#modal')
    agir('loadSave'); botao('Carregar')
    dia = estado()['day']; pg.reload(); botao('Continuar'); assert estado()['day'] >= dia

    # ---------- ataques ----------
    antes = estado()['money']
    adulterado = json.loads(codigo); adulterado['data'] = adulterado['data'].replace('"version":1', '"version":1,"x":1')
    importar(json.dumps(adulterado)); assert pg.is_visible('#modal'); botao('Cancelar')
    for lixo in ['{ruim', 'null', '[]']:
        importar(lixo); botao('Cancelar')
    assert estado()['money'] >= antes * 0.99

    hostil = estado()
    hostil['businesses'][0]['staff'] = [dict(id=hostil['nextId'] - 1, name='<img src=x onerror="window.pwned=1">', role='gerente', skill=1, morale=100, wage=5)]
    importar(selar(hostil)); assert pg.is_visible('#modal'); botao('Cancelar')
    hostil = estado(); hostil['log'].insert(0, dict(day=0, text='<img src=x onerror="window.pwned=1"><script>window.pwned=1</script>', kind='info', value=0))
    hostil['log'] = hostil['log'][:250]
    importar(selar(hostil)); aba('home'); pg.wait_for_timeout(400)
    assert pg.evaluate('window.pwned') is None and pg.locator('#view img, #view script').count() == 0, 'XSS'

    # CSP bloqueia script injetado e rede
    pg.evaluate('document.addEventListener("securitypolicyviolation", e => (window.blocked = window.blocked || []).push(e.violatedDirective))')
    pg.evaluate('''() => { document.body.insertAdjacentHTML('beforeend', '<img id="x" src="x-invalida" onerror="window.pwned=1">');
        const s = document.createElement('script'); s.textContent = 'window.pwned=1'; document.body.appendChild(s);
        fetch('https://example.com/vazar').catch(() => {}); }''')
    pg.wait_for_timeout(500)
    bloqueios = pg.evaluate('window.blocked || []')
    assert pg.evaluate('window.pwned') is None, 'CSP não bloqueou'
    assert any('script-src' in b for b in bloqueios) and any('connect-src' in b for b in bloqueios), bloqueios
    erros[:] = [e for e in erros if 'Content Security Policy' not in e and 'x-invalida' not in e and 'Failed to load resource' not in e]

    # salvamento adulterado no armazenamento: volta para a reserva
    pg.reload(); botao('Continuar')
    # sai do jogo (ele salva ao sair), altera o arquivo por fora e abre de novo
    pg.goto((ROOT / 'README.md').as_uri())
    mudou = pg.evaluate(f"""() => {{ const bom = localStorage.getItem("{KEY}");
        const ruim = bom.replace(/money\\\\":[0-9.]+/, 'money\\\\":999999999999');
        localStorage.setItem("{KEY}", ruim); return ruim !== bom; }}""")
    assert mudou, 'o teste não conseguiu adulterar o arquivo'
    pg.goto(url)
    assert 'Restauramos a cópia anterior' in pg.inner_text('#modal')
    botao('Continuar'); assert estado()['money'] != 999999999999

    ajustes(); agir('askReset'); botao('Reiniciar'); assert estado()['money'] == 100
    assert pg.evaluate('localStorage.getItem("meuPrimeiroMilhao.save.reserva")') is None
    assert pg.evaluate('document.documentElement.scrollWidth') <= largura
    assert not erros, erros
    ctx.close()

with sync_playwright() as p:
    navegador = p.chromium.launch()
    for pasta in ['dist/index.html', 'MeuPrimeiroMilhao-arquivo-unico.html']:
        for tela in [(360, 780), (320, 640)]:
            jogar(navegador, (ROOT / pasta).as_uri(), *tela)
            print('ok ', pasta, f'{tela[0]}x{tela[1]}')
    navegador.close()
