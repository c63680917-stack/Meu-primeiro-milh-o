# Relatório da versão 2.4

## Compatibilidade com a 2.3
Os campos novos recebem valores padrão ao carregar; dinheiro, poupança, dia, XP, cursos, bens, empréstimos,
conquistas, extrato e equipe não mudam. Testado com um salvamento gerado pelo motor real da 2.3
(`tests/fixtures/salvamento-2.3.json`). Uma cópia intacta fica em `meuPrimeiroMilhao.save.v23`.
Um salvamento já gravado pela 2.4 não abre na 2.3.

Mudanças de comportamento para quem vem da 2.3:
- Cada funcionário antigo recebe uma personalidade fixa (pode mudar um pouco a receita e nunca o salário).
- Eventos ruins deixaram de cobrar na hora: agora há escolha e prazo.
- Conquistas novas já cumpridas pagam o prêmio uma única vez.

## Equilíbrio econômico
Simulação com o mesmo robô (compra, melhora e contrata), duas partidas por modo. Valores: dia do jogo.

| Marco | 2.3 | 2.4 respondendo decisões | 2.4 sem responder |
|---|---|---|---|
| R$ 1 milhão | ~275 | ~263 | ~248 |
| R$ 100 milhões | ~871 | ~838 | ~805 |
| R$ 1 bilhão | ~1418 | ~1322 | ~1307 |

Com gerentes nomeados e treinados, R$ 1 milhão veio por volta do dia 245 (período curto de 500 dias).

- A 2.4 ficou de 4% a 12% mais rápida. Uma versão intermediária dava 20%: os prêmios novos foram reduzidos.
- Deixar as decisões vencerem rendeu um pouco mais que responder com o robô, que escolhe de forma simples
  (sempre a opção "do gerente"). Não foi medido um jogador que escolhe a melhor opção em cada caso.
- Salários, preços de empresas, imóveis, veículos, ativos e empréstimos da 2.3 foram revisados e mantidos.
- Testes confirmam que comprar, melhorar e vender nunca dá lucro, mesmo com o desconto de Engenharia.
- As empresas avançadas têm retorno lento (300 a 400 dias): servem para aplicar muito capital.

## Conquistas pedidas
R$ 10 milhões, R$ 100 milhões e R$ 1 bilhão já existiam na 2.3 e foram mantidas. A nova meta de patrimônio
é R$ 10 bilhões, junto de conquistas de rede, equipe, gerentes, empresas avançadas, decisões e cursos.

## Testes executados
Executados no build final (29/12/2026), com Node 22 e Chromium:

| Teste | Resultado |
|---|---|
| `tests/seguranca.test.js` (inalterado) | 12 de 12 |
| `tests/navegador.py` (inalterado) | 4 de 4 |
| `tests/revisao.py` (inalterado) | 36 de 36 |
| `tests/tutorial.py` (inalterado) | 41 de 41 |
| `tests/partida_real.py` (inalterado) | 54 de 54 |
| `tests/v24.test.js` (novo: regras, economia, migração, adulteração) | 16 de 16 |
| `tests/v24.py` (novo: telas, migração, exportar/importar, telas pequenas, console) | 21 de 21 |

## Não testado
APK em Android real, Safari, Firefox, leitor de tela, `npm install`/`npm audit` (pacotes indisponíveis neste
ambiente) e o resultado da execução no GitHub Actions.
