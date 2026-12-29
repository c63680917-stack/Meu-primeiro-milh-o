"""Regressões da revisão 2.2: valores em português, janelas, relógio, duas abas, telas e tentativas de trapaça.
Uso: npm run build && python3 tests/revisao.py [dist/index.html] [pasta-para-capturas]"""
import hashlib, hmac, json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html')).resolve().as_uri()
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
K = 'meuPrimeiroMilhao.save.v2'
LEGADO, RESERVA = 'meuPrimeiroMilhao.save', 'meuPrimeiroMilhao.save.reserva'
res = []

def anotar(nome, ok, detalhe=''):
    res.append(ok)
    print(('OK    ' if ok else 'FALHA ') + nome + (f'  [{detalhe}]' if detalhe else ''), flush=True)

def selar(estado):
    dados = json.dumps(estado, ensure_ascii=False, separators=(',', ':'))
    return json.dumps({'app': 'meu-primeiro-milhao', 'format': 2, 'data': dados,
                       'seal': hmac.new(b'meu-primeiro-milhao/progresso/v2', dados.encode(), hashlib.sha256).hexdigest()})

with sync_playwright() as p:
    nav = p.chromium.launch()
    erros = []
    def abrir(w=360, h=780, ctx=None, comecar=True):
        ctx = ctx or nav.new_context(viewport={'width': w, 'height': h}, locale='pt-BR', has_touch=True)
        pg = ctx.new_page(); pg.set_default_timeout(4000)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.clock.install(); pg.goto(URL)
        if comecar:
            pg.click('#modal button >> text="Pular tutorial"'); pg.click('[data-speed="0"]')
        return ctx, pg
    st = lambda pg: json.loads(json.loads(pg.evaluate(f'localStorage.getItem("{K}")'))['data'])
    aba = lambda pg, v: pg.click(f'#tabs [data-view="{v}"]')
    def ir(pg, v, s):
        aba(pg, v)
        if v == 'more' and pg.locator('.back').count():
            pg.click('.back')
        pg.click(f'[data-act="sub"][data-args="{v},{s}"]')

    # ---------- Valores digitados ----------
    casos = [('50', 50), ('10,50', 10.5), ('10.5', 10.5), ('1.000', 1000), ('1.000,50', 1000.5), ('R$ 25', 25),
             ('2000000', None), ('-5', None), ('1e2', None), ('abc', None), ('1,000.00', None), ('<img src=x onerror=alert(1)>', None)]
    base = None
    for texto, esperado in casos:
        ctx, pg = abrir()
        s = st(pg); s['money'] = 5000          # dinheiro só para testar a leitura do campo
        pg.evaluate('([k, v]) => localStorage.setItem(k, v)', [K, selar(s)])
        ir(pg, 'more', 'settings'); pg.click('[data-act="loadSave"]'); pg.click('#modal button >> text="Carregar"')
        ir(pg, 'wealth', 'bank')
        pg.click('#sav'); pg.keyboard.type(texto); pg.click('[data-act="deposit"]')
        ir(pg, 'more', 'settings'); pg.click('[data-act="save"]')
        guardado = st(pg)['savings']
        anotar(f'Depósito digitando {texto!r}', guardado == (esperado or 0), f'guardado {guardado}')
        ctx.close()

    # ---------- Janela aberta ----------
    ctx, pg = abrir(comecar=False)
    escapou = False
    for _ in range(14):
        pg.keyboard.press('Tab')
        escapou |= pg.evaluate('document.activeElement !== document.body && !document.activeElement.closest("#modal")')
    anotar('Teclado não sai da janela aberta', not escapou)
    pg.click('#modal button >> text="Pular tutorial"')
    aba(pg, 'work')
    anotar('Tela volta a responder ao fechar a janela', pg.locator('#view .segments').count() == 1)
    ctx.close()

    # ---------- Relógio do aparelho ----------
    ctx, pg = abrir()
    pg.click('[data-speed="1"]'); pg.clock.run_for(6000)
    antes = pg.inner_text('#date'); agora = pg.evaluate('Date.now()')
    pg.clock.set_system_time((agora - 3600000) / 1000); pg.clock.run_for(20000)
    anotar('Atrasar o relógio em 1 h não congela o jogo', pg.inner_text('#date') != antes, f"{antes} -> {pg.inner_text('#date')}")
    antes = int(pg.inner_text('#date').split('dia ')[1]); pg.clock.set_system_time((agora + 86400000) / 1000); pg.clock.run_for(2600)
    andou = int(pg.inner_text('#date').split('dia ')[1]) - antes
    anotar('Adiantar o relógio em 1 dia não dá tempo de graça', andou <= 2, f'{andou} dias')
    ctx.close()

    # ---------- Duas abas ----------
    ctx, a = abrir()
    _, b = abrir(ctx=ctx, comecar=False)
    b.click('#modal button >> text="Continuar"'); b.click('[data-speed="0"]')
    a.wait_for_timeout(200)
    if a.locator('text="Continuar aqui"').count():
        a.click('text="Continuar aqui"')
    b.wait_for_timeout(200)
    if b.locator('text="Continuar aqui"').count():
        b.click('text="Continuar aqui"')
    aba(a, 'work'); a.click('[data-args="panfleto"]'); a.click('[data-args="panfleto"]'); b.wait_for_timeout(300)
    anotar('Aba antiga é pausada quando a outra salva', 'outra janela' in b.inner_text('#modal'))
    b.evaluate('window.dispatchEvent(new Event("pagehide"))')
    anotar('Aba antiga não sobrescreve o progresso', st(a)['stats']['shifts'] == 2)
    b.click('text="Continuar aqui"'); aba(b, 'work'); b.click('[data-args="panfleto"]')
    anotar('"Continuar aqui" carrega o progresso novo', st(b)['stats']['shifts'] == 3)
    ctx.close()

    # ---------- Carregar com o principal estragado ----------
    ctx, pg = abrir()
    aba(pg, 'work'); pg.click('[data-args="panfleto"]'); pg.click('[data-args="panfleto"]')
    ir(pg, 'more', 'settings'); pg.evaluate(f'localStorage.setItem("{K}", "lixo")')
    pg.click('[data-act="loadSave"]'); pg.click('#modal button >> text="Carregar"')
    anotar('Carregar avisa quando usa a cópia de reserva', 'cópia anterior' in pg.inner_text('#toasts'))
    ctx.close()

    # ---------- Trapaça ----------
    ctx, pg = abrir()
    anotar('Objetos internos (saldo e preços) não aparecem no console',
           pg.evaluate('[typeof Engine, typeof DATA, typeof Security, typeof G].join()') == 'undefined,undefined,undefined,undefined')
    for acao, args in [('buyProperty', 'torre'), ('buyVehicle', 'hiper'), ('work', 'consultor'), ('work', '__proto__'), ('borrow', 'corporativo'),
                       ('redeem', 'TECH,-1'), ('investAll', 'x'), ('upgradeBusiness', '99'), ('constructor', ''), ('go', 'toString'), ('go', '__proto__'), ('sub', 'work,x')]:
        pg.evaluate('''([a, g]) => { const t = document.createElement("button"); t.dataset.act = a; t.dataset.args = g;
            document.querySelector("#view").appendChild(t); t.click(); t.remove(); }''', [acao, args])
    anotar('Botões forjados no HTML não dão dinheiro nem quebram a tela',
           st(pg)['money'] == 100 and 'Algo deu errado' not in pg.inner_text('#toasts') and not erros)
    # saldo editado direto no armazenamento, sem refazer o selo
    ir(pg, 'more', 'settings'); pg.click('[data-act="save"]')
    bruto = pg.evaluate(f'localStorage.getItem("{K}")')
    pg.evaluate('([k, v]) => localStorage.setItem(k, v)', [K, bruto.replace('\\"money\\":100', '\\"money\\":999999999')])
    pg.click('[data-act="loadSave"]'); pg.click('#modal button >> text="Carregar"')
    aba(pg, 'home')
    anotar('Saldo editado no salvamento é recusado', '999' not in pg.inner_text('#hud'))
    ctx.close()

    # limites conhecidos: estes dois "passam" porque nenhum jogo sem servidor consegue impedir
    for nome, chave, conteudo in [('selo refeito por quem leu o código', K, lambda s: selar(s)),
                                  ('arquivo antigo sem selo', LEGADO, lambda s: json.dumps(s))]:
        ctx, pg = abrir()
        s = st(pg); s['money'] = 1e9
        # grava depois que o jogo sai da página, para o salvamento automático não desfazer a edição
        pg.goto((ROOT / 'README.md').as_uri())
        pg.evaluate('([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }', [chave, conteudo(s)])
        pg.goto(URL)
        pg.click('#modal button >> text="Continuar"')
        ir(pg, 'more', 'stats')
        aceito = 'bi' in pg.inner_text('#hud')
        marcado = 'Importado sem selo' in pg.inner_text('#view')
        print(f'LIMITE  {nome}: aceito={aceito}, marcado como não verificado={marcado}')
        ctx.close()

    # ---------- Telas ----------
    telas = [('home', None), ('work', 'jobs'), ('work', 'career'), ('business', 'mine'), ('business', 'staff'), ('business', 'shop'),
             ('wealth', 'property'), ('wealth', 'vehicle'), ('wealth', 'invest'), ('wealth', 'bank'), ('more', None),
             ('more', 'loans'), ('more', 'awards'), ('more', 'stats'), ('more', 'settings'), ('more', 'help')]
    medir = '''() => { const W = innerWidth, problemas = [];
      if (document.documentElement.scrollWidth > W) problemas.push('rolagem horizontal');
      for (const el of document.querySelectorAll('#view button, #view select, #view input, #view .card, #hud .pill, #tabs button, #clock button')) {
        const r = el.getBoundingClientRect();
        if (r.right > W + 1 || r.left < -1) problemas.push('fora da tela ' + el.className);
        if (el.matches('button,select,input') && (el.offsetHeight < 44 || el.offsetWidth < 44)) problemas.push('alvo ' + el.offsetWidth + 'x' + el.offsetHeight);
      }
      return [...new Set(problemas)]; }'''
    for w, h in [(320, 568), (360, 640), (360, 780), (412, 915), (768, 1024), (1280, 800), (640, 360), (780, 360), (915, 412)]:
        ctx, pg = abrir(w, h)
        aba(pg, 'work')
        for _ in range(5):
            pg.click('[data-args="panfleto"]')
        ir(pg, 'business', 'shop'); pg.click('[data-args="barraca"]')
        problemas = []
        for v, s in telas:
            aba(pg, v)
            if s:
                ir(pg, v, s)
            elif v == 'more' and pg.locator('.back').count():
                pg.click('.back')
            pg.clock.run_for(4000)
            problemas += [f'{v}/{s}: {x}' for x in pg.evaluate(medir)]
            if SHOTS and (w, h) in [(360, 780), (780, 360), (320, 568)] and (v, s) in [('home', None), ('wealth', 'bank')]:
                pg.wait_for_timeout(700); pg.screenshot(path=str(SHOTS / f'{w}x{h}-{v}.png'))
        anotar(f'Tela {w}x{h}: 16 telas sem cortes e com alvos de toque de 44 px', not problemas, '; '.join(problemas[:3]))
        if h <= 520:
            aba(pg, 'work'); pg.wait_for_timeout(500)
            alto = pg.locator('.hero').bounding_box()['height']
            anotar(f'Paisagem {w}x{h}: ilustração do topo compacta', alto <= 130, f'{alto:.0f} px')
        ctx.close()

    anotar('Nenhum erro de JavaScript', not erros, '; '.join(erros[:3]))
    nav.close()

print(f'\n{sum(res)} aprovados, {len(res) - sum(res)} falhas')
sys.exit(1 if not all(res) else 0)
