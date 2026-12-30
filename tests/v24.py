"""Testes da 2.4 no navegador, na versão de produção.
Uso: npm run build && python3 tests/v24.py [dist/index.html]"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
ARQUIVO = (ROOT / (sys.argv[1] if len(sys.argv) > 1 else 'dist/index.html')).resolve()
KEY = 'meuPrimeiroMilhao.save.v2'
ANTIGO = (ROOT / 'tests/fixtures/salvamento-2.3.json').read_text()
antigo = json.loads(json.loads(ANTIGO)['data'])
resultados, erros = [], []

def anotar(nome, ok, detalhe=''):
    resultados.append(bool(ok))
    print(('OK    ' if ok else 'FALHA ') + nome + (f'  [{detalhe}]' if detalhe else ''), flush=True)

with sync_playwright() as p:
    nav = p.chromium.launch()

    def abrir(w=360, h=780, save=ANTIGO):
        ctx = nav.new_context(viewport={'width': w, 'height': h}, has_touch=True, locale='pt-BR', reduced_motion='reduce')
        pg = ctx.new_page()
        pg.set_default_timeout(5000)
        pg.on('pageerror', lambda e: erros.append(str(e)))
        pg.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        pg.add_init_script(f'if (!localStorage.getItem("ja")) {{ localStorage.setItem("ja", "1"); localStorage.setItem("{KEY}", {json.dumps(save)}); }}')
        pg.clock.install()
        pg.goto(ARQUIVO.as_uri())
        return ctx, pg

    estado = lambda pg: json.loads(json.loads(pg.evaluate(f'localStorage.getItem("{KEY}")'))['data'])
    modal = lambda pg, t: pg.click(f'#modal button >> text="{t}"')

    def ir(pg, area, parte):
        pg.click(f'#tabs [data-view="{area}"]')
        if area == 'more' and pg.locator('.back').count():
            pg.click('.back')
        pg.click(f'[data-act="sub"][data-args="{area},{parte}"]')

    # ---------- Migração ----------
    ctx, pg = abrir()
    anotar('Salvamento da 2.3 abre na 2.4', 'Bem-vindo de volta' in pg.inner_text('#modal'))
    modal(pg, 'Continuar'); pg.click('[data-speed="0"]')
    s = estado(pg)
    iguais = all(s[k] == antigo[k] for k in ['money', 'savings', 'day', 'xp', 'courses', 'properties', 'vehicles', 'loans', 'achievements'])
    anotar('Progresso preservado na migração', iguais and [b['name'] for b in s['businesses']] == [b['name'] for b in antigo['businesses']])
    anotar('Funcionários ganham personalidade e carreira', all('trait' in f and f['grade'] == 0 for b in s['businesses'] for f in b['staff']))
    anotar('Cópia intacta do salvamento 2.3 é guardada', pg.evaluate('localStorage.getItem("meuPrimeiroMilhao.save.v23")') == ANTIGO)

    # ---------- Funcionários pela tela ----------
    ir(pg, 'business', 'staff')
    pg.locator('[data-act="career"]').first.click()
    anotar('Carreira mostra promoção, cargos e quatro treinos', pg.locator('.career .trainings .btn').count() == 4 and pg.locator('.career .option').count() == 4)
    antes = estado(pg)
    pg.locator('[data-act="coach"]:enabled').first.click()
    s = estado(pg)
    anotar('Treino por área cobra e melhora', s['money'] < antes['money'] and sum(s['businesses'][0]['staff'][0]['attrs'].values()) == sum(antes['businesses'][0]['staff'][0]['attrs'].values()) + 1)
    anotar('Botão de promoção explica o que falta', pg.locator('[data-act="promote"]').is_disabled() and 'Faltam' in pg.inner_text('[data-act="promote"]'))

    # ---------- Decisões: passa o tempo até surgir uma ----------
    pg.click('[data-speed="5"]')
    for _ in range(200):
        pg.clock.run_for(2500)
        if pg.locator('#tabs .badge').count():
            break
    pg.click('[data-speed="0"]')
    anotar('Surge uma decisão com aviso na barra inferior', pg.locator('#tabs .badge').count() == 1)
    pg.click('#tabs [data-view="home"]')
    anotar('Início avisa sobre a decisão', 'esperando sua resposta' in pg.inner_text('#view'))
    ir(pg, 'business', 'market')
    cartao = pg.locator('.decision').first
    anotar('Decisão mostra alternativas e consequências', cartao.locator('.choice').count() >= 2 and all(t.strip() for t in cartao.locator('.choice .sub').all_inner_texts()))
    pg.click('[data-speed="0"]')
    s = estado(pg) if False else None
    antes = pg.locator('.decision').count()
    cartao.locator('[data-act="choose"]:enabled').first.click()
    s = estado(pg)
    anotar('Escolher encerra a decisão e registra no extrato', pg.locator('.decision').count() == antes - 1 and s['stats']['decisions'] >= 1)
    pg.locator('[data-act="setPrice"][data-args$=",baixo"]').first.click()
    anotar('Estratégia de preços é aplicada e salva', any(b['price'] == 'baixo' for b in estado(pg)['businesses']))

    # ---------- Conteúdo novo ----------
    ir(pg, 'work', 'jobs')
    anotar('Novas profissões aparecem com requisito', pg.locator('[data-args="conselheiro"]').is_disabled() and pg.locator('[data-args="programador"]').count() == 1)
    ir(pg, 'work', 'career')
    anotar('Cursos avançados aparecem', pg.locator('[data-act="study"][data-args="governanca"]').count() == 1)
    ir(pg, 'business', 'shop')
    anotar('Empresas avançadas começam bloqueadas', all(pg.locator(f'[data-act="buyBusiness"][data-args="{t}"]').is_disabled() for t in ['logistica', 'tecnologia', 'aerea', 'usina']))

    # ---------- Exportar e importar ----------
    ir(pg, 'more', 'settings'); pg.click('[data-act="save"]'); original = estado(pg)
    pg.click('[data-act="exportSave"]'); codigo = pg.input_value('#code'); modal(pg, 'Fechar')
    pg.click('[data-act="askReset"]'); modal(pg, 'Reiniciar')
    ir(pg, 'more', 'settings'); pg.click('[data-act="importSave"]'); pg.fill('#code', codigo); modal(pg, 'Importar')
    s = estado(pg)
    anotar('Exportar e importar um progresso 2.4', all(s[k] == original[k] for k in ['money', 'day', 'businesses', 'pending', 'later', 'rivals', 'stats']))
    ir(pg, 'more', 'settings'); pg.click('[data-act="importSave"]'); pg.fill('#code', ANTIGO); modal(pg, 'Importar')
    s = estado(pg)
    anotar('Importar um código exportado na 2.3', s['money'] == antigo['money'] and s['day'] == antigo['day'])
    ctx.close()

    # ---------- Salvamento da 2.4 anterior: mesma contagem de dias e resumo do banco ----------
    anterior = (ROOT / 'tests/fixtures/salvamento-2.4.json').read_text()
    velho = json.loads(json.loads(anterior)['data'])
    ctx, pg = abrir(save=anterior)
    topo = velho['day'] + 1
    anotar('Salvamento da 2.4 anterior abre com o mesmo dia', f'Dia {topo}' in pg.inner_text('#modal'))
    modal(pg, 'Continuar'); pg.click('[data-speed="0"]')
    s = estado(pg)
    anotar('Nada se perde nem se duplica', all(s[k] == velho[k] for k in ['money', 'savings', 'day', 'log', 'history', 'businesses', 'pending', 'rivals', 'stats']))
    ir(pg, 'more', 'stats')
    linha = pg.locator('.row', has_text='Dia atual').inner_text()
    anotar('Topo e Estatísticas mostram o mesmo dia', f'dia {topo}' in pg.inner_text('#date') and linha.split()[-1] == str(topo), linha.replace('\n', ' '))
    pg.click('[data-speed="1"]'); pg.clock.run_for(2500 * 40); pg.click('[data-speed="0"]')
    d = int(pg.inner_text('#date').split('dia')[-1])
    ir(pg, 'wealth', 'bank')
    s = (pg.click('[data-speed="0"]'), ir(pg, 'more', 'settings'), pg.click('[data-act="save"]'), estado(pg))[-1]
    m = s['months'][-1]
    fecha = m['open'] + sum(m['in'].values()) - sum(m['out'].values())
    anotar('Resumo do mês fecha com o saldo salvo', abs(fecha - s['money']) < 0.05 and s['day'] + 1 == d, f'{fecha:.2f} x {s["money"]:.2f}')
    ir(pg, 'wealth', 'bank')
    anotar('Banco mostra o resumo por mês', pg.locator('.card.month').count() >= 1 and 'Saldo agora' in pg.inner_text('.card.month >> nth=0'))
    ctx.close()

    # ---------- Telas pequenas, com decisão, concorrente e carreira abertos ----------
    cheio = json.loads(codigo)
    for w, h in [(320, 568), (360, 640), (640, 360)]:
        ctx, pg = abrir(w, h, codigo)
        modal(pg, 'Continuar'); pg.click('[data-speed="0"]')
        ruins = []
        for area, parte in [('wealth', 'bank'), ('more', 'stats'), ('business', 'mine'), ('business', 'staff'), ('business', 'shop'), ('business', 'market'), ('work', 'jobs'), ('work', 'career'), ('more', 'awards')]:
            ir(pg, area, parte)
            if parte == 'staff' and pg.locator('[data-act="career"]').count():
                pg.locator('[data-act="career"]').first.click()
                if not pg.locator('.career').count():
                    pg.locator('[data-act="career"]').first.click()
            ruim = pg.evaluate('''() => [...document.querySelectorAll('#view button, #view .card, #view .attrs > div, #tabs button')].filter(e => {
                const r = e.getBoundingClientRect();
                return r.width && (r.right > innerWidth + 1 || r.left < -1 || (e.tagName === 'BUTTON' && (r.height < 44 || e.scrollWidth > e.clientWidth + 2)));
              }).map(e => e.textContent.trim().slice(0, 30))''')
            if ruim or pg.evaluate('document.documentElement.scrollWidth > innerWidth'):
                ruins.append(f'{area}/{parte}: {ruim[:3]}')
        anotar(f'{w}x{h}: telas novas sem corte e com botões tocáveis', not ruins, '; '.join(ruins[:4]))
        ctx.close()

    anotar('Nenhum erro no console', not erros, '; '.join(erros[:3]))
    nav.close()

print(f'\n{sum(resultados)} aprovados, {len(resultados) - sum(resultados)} falhas')
sys.exit(0 if all(resultados) else 1)
