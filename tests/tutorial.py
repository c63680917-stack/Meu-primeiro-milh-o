"""Tutorial de primeiro acesso na versão de produção.
Uso: npm run build && python3 tests/tutorial.py [dist/index.html] [pasta-para-capturas]"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
URL = (ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html')).resolve().as_uri()
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
SAVE, TUT = 'meuPrimeiroMilhao.save.v2', 'meuPrimeiroMilhao.tutorial'
TOTAL = 16
res, erros = [], []

def anotar(nome, ok, detalhe=''):
    res.append(ok)
    print(('OK    ' if ok else 'FALHA ') + nome + (f'  [{detalhe}]' if detalhe else ''), flush=True)

MEDIR = '''() => {
  const ring = document.querySelector('#tour .ring'), panel = document.querySelector('#tour .panel').getBoundingClientRect();
  const problemas = [];
  if (document.querySelector('#tour').hidden || ring.hidden) return ['destaque ausente'];
  const a = ring.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  /* o alvo é o que está dentro do anel (6 px de folga) */
  const x0 = Math.max(0, a.left + 6), x1 = Math.min(W, a.right - 6), y0 = Math.max(0, a.top + 6), y1 = Math.min(H, a.bottom - 6);
  const sobre = Math.max(0, Math.min(x1, panel.right) - Math.max(x0, panel.left)) * Math.max(0, Math.min(y1, panel.bottom) - Math.max(y0, panel.top));
  const area = Math.max(0, x1 - x0) * Math.max(0, y1 - y0), total = (a.width - 12) * (a.height - 12);
  const livre = (area - sobre) / total;
  if (panel.left < -1 || panel.right > W + 1 || panel.top < -1 || panel.bottom > H + 1) problemas.push('balão fora da tela');
  const p = document.querySelector('#tour .panel');
  if (p.scrollHeight > p.clientHeight + 2) problemas.push('balão com rolagem');
  for (const b of p.querySelectorAll('button')) if (b.offsetHeight < 44) problemas.push('botão baixo ' + b.offsetHeight);
  return { problemas, livre };
}'''

with sync_playwright() as p:
    nav = p.chromium.launch()

    def abrir(w=360, h=780, ctx=None):
        ctx = ctx or nav.new_context(viewport={'width': w, 'height': h}, locale='pt-BR', has_touch=True)
        ctx.add_init_script('window.Capacitor={Plugins:{App:{addListener:(n,f)=>{window.voltar=f},exitApp:()=>{window.saiu=true}}}};')
        pg = ctx.new_page(); pg.set_default_timeout(5000)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.clock.install(); pg.goto(URL); pg.clock.run_for(500)
        return ctx, pg
    st = lambda pg: json.loads(json.loads(pg.evaluate(f'localStorage.getItem("{SAVE}")'))['data'])
    tut = lambda pg: json.loads(pg.evaluate(f'localStorage.getItem("{TUT}")') or 'null')
    botao = lambda pg, t: pg.click(f'#modal button >> text="{t}"')
    passo = lambda pg: pg.inner_text('#tour .progress span') if pg.locator('#tour .progress').is_visible() else f"{tut(pg)['step'] + 1} de {TOTAL}"
    def tour(pg, a):
        pg.click(f'[data-tour-act="{a}"]'); pg.clock.run_for(600)
    ALVOS = {3: '#tabs [data-view="work"]', 6: '[data-tour="job-panfleto"] .btn', 8: '#tabs [data-view="business"]',
             11: '#tabs [data-view="wealth"]', 15: '#tabs [data-view="more"]'}

    # ---------- Apresentação ----------
    ctx, pg = abrir()
    texto = pg.inner_text('#modal')
    anotar('Jogador novo vê a apresentação com o guia', pg.locator('#modal .guide').count() == 1 and 'Vou ensinar tudo' in texto)
    anotar('Apresentação tem Começar e Pular', pg.locator('#modal button >> text="Começar tutorial"').count() == 1 and pg.locator('#modal button >> text="Pular tutorial"').count() == 1)
    pg.reload(); pg.clock.run_for(500)
    anotar('Fechar na apresentação mostra a apresentação de novo', pg.locator('#modal button >> text="Começar tutorial"').count() == 1)
    pg.evaluate('window.voltar()')
    anotar('Botão voltar na apresentação sai do app', pg.evaluate('window.saiu === true'))
    botao(pg, 'Pular tutorial'); pg.reload(); pg.clock.run_for(500)
    anotar('Quem pulou não vê o tutorial de novo', 'Bem-vindo de volta' in pg.inner_text('#modal') and tut(pg)['status'] == 'skipped')
    botao(pg, 'Continuar'); pg.clock.run_for(300)
    anotar('Pular não dá dinheiro nem XP', st(pg)['money'] == 100 and st(pg)['xp'] == 0 and not pg.locator('#tour').is_visible())
    ctx.close()

    # ---------- Percurso completo em vários tamanhos ----------
    for w, h in [(320, 568), (360, 640), (360, 780), (412, 915), (768, 1024), (640, 360), (780, 360)]:
        ctx, pg = abrir(w, h)
        botao(pg, 'Começar tutorial'); pg.clock.run_for(800)
        problemas, menor = [], 1.0
        for n in range(1, TOTAL + 1):
            pg.wait_for_timeout(450); pg.clock.run_for(600)
            if passo(pg) != f'{n} de {TOTAL}':
                problemas.append(f'etapa {n}: indicador {passo(pg)}'); break
            m = pg.evaluate(MEDIR)
            if isinstance(m, list):
                problemas.append(f'etapa {n}: {m}')
            else:
                menor = min(menor, m['livre'])
                problemas += [f'etapa {n}: {x}' for x in m['problemas']]
                if m['livre'] < (0.9 if n in ALVOS else 0.45):
                    problemas.append(f"etapa {n}: só {m['livre']:.0%} do destaque visível")
            if SHOTS and (w, h) in [(360, 780), (320, 568), (640, 360)] and n in (1, 6, 9, 13, 16):
                pg.screenshot(path=str(SHOTS / f'{w}x{h}-{n:02}.png'))
            if n in ALVOS:
                pg.click(ALVOS[n]); pg.clock.run_for(600)
            else:
                tour(pg, 'next')
        anotar(f'{w}x{h}: 16 etapas com destaque visível e balão na tela', not problemas, '; '.join(problemas[:4]) or f'menor área livre {menor:.0%}')
        if (w, h) == (360, 780):
            s = st(pg) if False else None
            pg.click('#tabs [data-view="more"]'); pg.click('[data-args="more,settings"]'); pg.click('[data-act="save"]')
            s = st(pg)
            anotar('Ao concluir, só há o ganho do turno real (R$ 30 + prêmio de R$ 20)', s['money'] == 150 and s['xp'] == 10 and s['stats']['shifts'] == 1 and s['day'] == 0, f"saldo {s['money']}, XP {s['xp']}, dia {s['day']}")
            anotar('Concluído fica registrado e o destaque some', tut(pg)['status'] == 'done' and not pg.locator('#tour').is_visible())
            pg.reload(); pg.clock.run_for(500)
            anotar('Depois de concluir não volta sozinho', 'Bem-vindo de volta' in pg.inner_text('#modal'))
        ctx.close()

    # ---------- Todo botão dentro de um destaque pode ser alcançado ----------
    for w, h in [(320, 568), (360, 640), (360, 780), (640, 360)]:
        ctx, pg = abrir(w, h)
        botao(pg, 'Começar tutorial'); pg.clock.run_for(800)
        presos = []
        for n in range(1, TOTAL + 1):
            pg.wait_for_timeout(450); pg.clock.run_for(600)
            quantos = pg.evaluate('''() => { const r = document.querySelector('#tour .ring').getBoundingClientRect();
                window.alvos = [...document.querySelectorAll('#view button, #view input, #clock button, #tabs button')].filter(b => { const c = b.getBoundingClientRect(),
                x = c.left + c.width / 2, y = c.top + c.height / 2; return !b.disabled && x > r.left && x < r.right && y > r.top && y < r.bottom; });
                return window.alvos.length; }''')
            for i in range(quantos):
                pg.evaluate('''i => { const b = window.alvos[i]; if (!b.closest('#tabs,#topbar')) { const bar = document.querySelector('#topbar');
                    scrollBy(0, b.getBoundingClientRect().top - (getComputedStyle(bar).position === 'sticky' ? bar.offsetHeight : 0) - 12); } }''', i)
                pg.clock.run_for(400); pg.wait_for_timeout(350); pg.clock.run_for(200)
                ok = pg.evaluate('''i => { const b = window.alvos[i], c = b.getBoundingClientRect();
                    const e = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2); return !!e && b.contains(e); }''', i)
                if not ok:
                    presos.append(f'etapa {n}, botão {i}')
            tour(pg, 'next') if n < TOTAL else None
        anotar(f'{w}x{h}: botões destacados podem ser tocados', not presos, '; '.join(presos[:4]))
        ctx.close()

    # ---------- Controles, bloqueio e botões destacados ----------
    ctx, pg = abrir()
    botao(pg, 'Começar tutorial'); pg.clock.run_for(800)
    anotar('Voltar fica desativado na primeira etapa', pg.locator('[data-tour-act="prev"]').is_disabled())
    d = pg.inner_text('#date'); pg.clock.run_for(20000)
    anotar('Tempo parado durante o tutorial', pg.inner_text('#date') == d)
    tour(pg, 'next'); tour(pg, 'prev')
    anotar('Avançar e Voltar', passo(pg) == f'1 de {TOTAL}')
    pg.mouse.click(*[pg.locator('#tabs [data-view="more"]').bounding_box()[k] + 20 for k in ('x', 'y')])
    pg.locator('#tabs [data-view="more"]').focus(); pg.keyboard.press('Enter'); pg.keyboard.press('2')
    anotar('Toque e teclado fora do destaque não fazem nada', pg.locator('#tabs .active').inner_text() == 'Início' and passo(pg) == f'1 de {TOTAL}')
    tour(pg, 'next')
    ok = True
    for v in ['0', '2', '5', '1']:
        pg.click(f'[data-speed="{v}"]'); ok &= 'active' in pg.get_attribute(f'[data-speed="{v}"]', 'class')
    anotar('Etapa do tempo: os 4 botões de velocidade funcionam', ok)
    tour(pg, 'next'); tour(pg, 'next')
    anotar('Avançar em etapa prática leva à tela certa sem travar', passo(pg) == f'4 de {TOTAL}' and pg.locator('#tabs .active').inner_text() == 'Trabalho')
    tour(pg, 'next'); tour(pg, 'next'); tour(pg, 'next')
    anotar('Dá para passar sem trabalhar', passo(pg) == f'7 de {TOTAL}' and 'Cada turno paga' in pg.inner_text('#tour'))
    for _ in range(3):
        tour(pg, 'next')
    pg.click('[data-args="business,staff"]'); pg.clock.run_for(400)
    anotar('Etapa administrar: aba Equipe funciona', 'Equipe' in pg.inner_text('#view .segments .on'))
    tour(pg, 'next'); tour(pg, 'next')
    pg.click('[data-args="wealth,invest"]'); pg.clock.run_for(400)
    anotar('Etapa bens: aba Investir funciona', 'Investir' in pg.inner_text('#view .segments .on'))
    tour(pg, 'next')
    pg.fill('#sav', '10'); pg.click('[data-act="deposit"]'); pg.clock.run_for(400)
    anotar('Etapa banco: Depositar funciona', 'Depósito' in pg.inner_text('#toasts'))
    tour(pg, 'next'); pg.click('[data-args="more,loans"]'); pg.clock.run_for(600)
    anotar('Etapa empréstimos: o botão abre a tela', pg.locator('#loan-micro').count() == 1)
    tour(pg, 'next'); tour(pg, 'next')
    pg.click('[data-args="more,help"]'); pg.clock.run_for(600)
    anotar('Última etapa: tocar em um item do menu abre e conclui', 'Ver o tutorial' in pg.inner_text('#view') and tut(pg)['status'] == 'done')
    ctx.close()

    # ---------- Continuar de onde parou ----------
    ctx, pg = abrir()
    botao(pg, 'Começar tutorial'); pg.clock.run_for(800)
    for _ in range(4):
        tour(pg, 'next')
    antes = pg.inner_text('#hud')
    pg.reload(); pg.clock.run_for(500); botao(pg, 'Continuar'); pg.clock.run_for(800)
    anotar('Reabrir no meio continua na mesma etapa', passo(pg) == f'5 de {TOTAL}' and pg.inner_text('#hud') == antes)
    pg.evaluate('window.voltar()'); pg.clock.run_for(500)
    anotar('Botão voltar do Android retorna uma etapa', passo(pg) == f'4 de {TOTAL}')
    tour(pg, 'skip')
    anotar('Pular no meio libera o jogo', tut(pg)['status'] == 'skipped' and not pg.locator('#tour').is_visible())
    pg.click('#tabs [data-view="home"]')
    anotar('Navegação normal depois de pular', pg.locator('#tabs .active').inner_text() == 'Início')
    ctx.close()

    # ---------- Jogador antigo e reinício manual ----------
    ctx, pg = abrir()
    botao(pg, 'Pular tutorial')
    pg.click('#tabs [data-view="work"]'); pg.click('[data-args="panfleto"]')
    pg.evaluate(f'localStorage.removeItem("{TUT}")'); pg.reload(); pg.clock.run_for(500)
    anotar('Jogador da 2.2 (com salvamento) não recebe o tutorial', 'Bem-vindo de volta' in pg.inner_text('#modal'))
    botao(pg, 'Continuar'); pg.click('[data-speed="0"]')
    antes = st(pg)
    for origem, acao in [('help', 'Ver o tutorial'), ('settings', 'Reiniciar tutorial')]:
        pg.click('#tabs [data-view="more"]')
        if pg.locator('.back').count():
            pg.click('.back')
        pg.click(f'[data-args="more,{origem}"]'); pg.click(f'#view button >> text="{acao}"'); pg.clock.run_for(800)
        anotar(f'"{acao}" abre na etapa 1', passo(pg) == f'1 de {TOTAL}')
        for _ in range(5):
            tour(pg, 'next')
        pg.click('[data-tour="job-panfleto"] .btn') if origem == 'none' else None
        tour(pg, 'skip')
    agora = st(pg)
    anotar('Rever o tutorial não muda o progresso financeiro', all(agora[k] == antes[k] for k in ['money', 'savings', 'xp', 'energy', 'day', 'stats']))
    ctx.close()

    anotar('Nenhum erro de JavaScript ou de CSP', not erros, '; '.join(erros[:3]))
    nav.close()

print(f'\n{sum(res)} aprovados, {len(res) - sum(res)} falhas')
sys.exit(1 if not all(res) else 0)
