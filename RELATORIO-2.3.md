# Meu Primeiro Milhão 2.3 — relatório

## O que entrou
- **Tutorial de primeiro acesso** com o guia Léo (personagem desenhado em SVG, com expressões e animações):
  apresentação com "Começar tutorial" e "Pular tutorial", e 16 etapas sobre os elementos reais, com destaque
  luminoso, Avançar, Voltar, Pular e indicador "N de 16".
- **Aprender jogando:** o jogador toca em Trabalho, faz um turno, e toca em Negócios, Patrimônio e Mais.
  Dá para usar "Avançar" sem fazer a ação. Nada obriga a gastar ou pegar empréstimo.
- **Tutorial e Ajuda** na área Mais, com um resumo dos botões de cada área; "Reiniciar tutorial" nas Configurações.
- **Salvamento do tutorial** em chave própria: aparece só para quem não tem salvamento, continua de onde parou
  e não volta depois de pulado. Quem já joga a 2.1 ou a 2.2 não o recebe.
- O emoji da mensagem inicial foi trocado pelo ícone do saco de dinheiro do jogo.

## Correção do extrato
**Não havia, nas conversas disponíveis, o pedido original dessa correção.** Corrigi o que encontrei no código;
se o problema que você quis relatar era outro, ele continua pendente.
- Receitas, custos, salários, impostos, parcelas e juros mudavam o saldo sem aparecer. Agora há uma linha por
  mês para cada um, e a soma do extrato confere com o saldo (teste com 20 partidas de 200 dias).
- Vale a partir da 2.3: dias já jogados não são reconstruídos. O extrato guarda até 250 linhas e mostra 80.
- Multa, equipamento quebrado e grande encomenda apareciam duas vezes.
- O fechamento do mês mostrava o lucro previsto como dinheiro recebido.
- O filtro "Saídas" caía sozinho em uma segunda linha.

## Testes aprovados (build final, em Chromium)
| Conjunto | Resultado |
|---|---|
| `tests/tutorial.py` — tutorial, controles, retomada e 7 tamanhos de tela | 41 de 41 |
| `tests/partida_real.py` — de R$ 100 a R$ 1 milhão só com cliques | 54 de 54 (dia 659, 248 turnos) |
| `tests/revisao.py` — correções da 2.2, telas e trapaça | 36 de 36 |
| `npm test` — proteções e extrato | 12 de 12 |
| `tests/navegador.py` — `dist/` e arquivo único em duas telas | 4 de 4 execuções |

Também conferido: a economia é idêntica à da 2.0 em 2.000 dias simulados; um salvamento da 2.1 abre na 2.3;
o tutorial vai até o fim no arquivo único.

## Comportamentos que vale saber
- O tempo fica parado enquanto o tutorial está aberto.
- Só o elemento destacado responde ao toque; "Pular tutorial" está sempre visível.
- Em telas pequenas o balão cobre parte de cartões grandes. Rolando a tela, os botões destacados ficam acessíveis.
- O turno feito no tutorial é um turno normal: paga R$ 30 e libera o prêmio de R$ 20 do primeiro emprego.
- "Reiniciar jogo" não reabre o tutorial, e o código exportado não leva o andamento dele.

## Pendente
- **Não testado:** APK em Android real (inclusive o botão voltar físico, aqui simulado), Safari, Firefox,
  leitor de tela, `npm install`, `npm audit` e a CSP dentro do Capacitor.
- **Exige servidor:** impedir salvamento forjado. Ver `SEGURANCA.md`.
