# Relatório da versão 2.4.1

## Problemas encontrados
1. **Dia 219 x 218:** o salvamento guarda os dias completados; o topo mostra o dia atual; Estatísticas exibia o
   número cru. Não havia progresso perdido nem repetido.
2. **Extrato:** guarda só os últimos 250 lançamentos, então não dava para conferir um mês inteiro; juros da
   poupança não apareciam; salários vinham somados com custos e impostos.
3. **Economia:** uma empresa nível 2 perdia cerca de 34% do lucro ignorando eventos (24% respondendo),
   principalmente por concorrentes frequentes, fortes e duradouros.
4. Trocar de cargo restaurava a moral de graça e contava como promoção.
5. Demitir o gerente deixava a gestão automática ligada.
6. O gerente escolhia candidatos pela relação habilidade/salário, muitas vezes os mais fracos.
7. A conquista de 30 contratações podia ser obtida contratando e demitindo em série.
8. Treinos fora da área da empresa cobravam e subiam o salário sem avisar que não aumentavam a produção.
9. "Reduzir movimento" não parava as animações decorativas.

## Correções
Ver `CHANGELOG.md`. Arquivos do jogo alterados: `www/js/data.js`, `engine.js`, `security.js`, `script.js`,
`www/css/style.css` e a versão publicada (`js/app.js`, `css/style.css`).

## Economia medida
Empresa nível 2 com dois funcionários, média de 40 partidas de 1000 dias, lucro real por dia:

| Empresa | Sem eventos | 2.4 ignorando | 2.4 respondendo | 2.4.1 ignorando | 2.4.1 respondendo |
|---|---|---|---|---|---|
| Barraca | 19,1 | 12,4 | 14,5 | 15,7 | 17,6 |
| Loja | 146 | 96 | 112 | 121 | 135 |
| Lanchonete | 385 | 253 | 295 | 319 | 356 |

Partida longa com o mesmo robô (dia do jogo, duas partidas):

| Marco | 2.3 | 2.4 respondendo | 2.4.1 respondendo | 2.4.1 ignorando |
|---|---|---|---|---|
| R$ 1 milhão | ~275 | ~263 | ~247 | ~241 |
| R$ 100 milhões | ~871 | ~838 | ~777 | ~807 |
| R$ 1 bilhão | ~1418 | ~1322 | ~1214 | ~1275 |

A 2.4.1 é de 10% a 14% mais rápida que a 2.3 para quem responde. É o número a observar jogando.
Salários, treinos, preços de empresas e rendimento dos investimentos foram revisados e não mudaram.

## Testes executados
Build final, Node 22 e Chromium (29/12/2026):

| Teste | Resultado |
|---|---|
| `seguranca.test.js` (inalterado) | 12 de 12 |
| `navegador.py` (inalterado) | 4 de 4 |
| `revisao.py` (inalterado) | 36 de 36 |
| `tutorial.py` (inalterado) | 41 de 41 |
| `partida_real.py` (inalterado) | 54 de 54 |
| `v24.test.js` (ampliado) | 20 de 20 |
| `v24.py` (ampliado) | 26 de 26 |

Nos testes da 2.4 foram alterados: o valor esperado da multa por recurso (de -1250 para -1000, porque o preço
mudou) e o salvamento antigo simulado, que passa a não ter o resumo mensal.

## O que permanece
- O evento "Sua empresa viralizou" não foi analisado nem alterado, a pedido.
- O resumo mensal não reconstrói o que aconteceu antes da atualização; o primeiro mês aparece como parcial.
- A lista do extrato continua limitada aos últimos 250 lançamentos.
- O save guarda "218" quando o topo mostra "219": é a contagem de dias completados, mantida por compatibilidade.
- Um salvamento gravado na 2.4.1 pode perder o resumo mensal se for aberto na 2.4.
- Não testado: APK em Android real, Safari, Firefox, leitor de tela e `npm audit`.
