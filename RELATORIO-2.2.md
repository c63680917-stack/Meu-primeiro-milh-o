# Meu Primeiro Milhão 2.2 — relatório de testes e revisão final

## Backup
- A 2.1 está no histórico Git, na tag `v2.1`; a revisão está na tag `v2.2`. O ZIP original da 2.1 não foi alterado.
- **Nada foi enviado ao GitHub:** a integração não tinha nenhum repositório acessível. O histórico vai no arquivo
  `MeuPrimeiroMilhao-historico.bundle` (`git clone MeuPrimeiroMilhao-historico.bundle -b revisao-2.2`).

## Testes aprovados (executados na versão final, em Chromium)

| Conjunto | Resultado | O que cobre |
|---|---|---|
| `tests/partida_real.py` | 54 de 54 | Partida de R$ 100 até R$ 1 milhão, só com cliques |
| `tests/revisao.py` | 36 de 36 | Valores digitados, janelas, relógio, duas abas, telas e trapaça |
| `npm test` | 11 de 11 | Proteções e validação do salvamento |
| `tests/navegador.py` | 4 de 4 execuções | `dist/` e arquivo único em 360x780 e 320x640: XSS, CSP, código adulterado, reserva |

Na partida real, o relógio foi simulado para o tempo passar mais rápido; nenhum dinheiro foi injetado.
O robô chegou a R$ 1 milhão no dia 614, com 241 turnos (cerca de 26 minutos de jogo em 1x).

- **Abas e botões:** as cinco abas e suas subtelas.
- **Trabalho:** salário, gasto e recuperação de energia, bloqueios, promoções e cursos.
- **Empresas e equipe:** comprar, melhorar, vender, contratar, treinar, dar aumento, demitir e anunciar vaga.
- **Patrimônio:** comprar, reformar e vender imóvel; comprar e vender veículo; aplicar e resgatar nos investimentos.
- **Banco:** depósito, saque, juros, empréstimos, parcelas, pagamento parcial e quitação.
- **Tempo:** pausa, 1x, 2x e 5x (com tolerância de 1 dia).
- **Salvamento:** salvar, carregar, exportar o código, importar, reabrir e reiniciar.
- **Offline:** nenhum pedido de rede durante a partida.
- **Telas:** 320x568, 360x640, 360x780, 412x915, 768x1024, 1280x800 e paisagem 640x360, 780x360 e 915x412.

## Falhas encontradas e corrigidas

| Gravidade | Falha (confirmada no navegador) | Correção |
|---|---|---|
| Alta | Digitar "1.000" movimentava R$ 1, e "10,50" virava R$ 1.050 | Leitura no formato brasileiro; texto inválido é recusado |
| Média | Uma aba antiga apagava o progresso feito em outra | A aba antiga pausa e recarrega o progresso novo |
| Média | Atrasar o relógio do aparelho em 1 h congelava o jogo | Intervalo negativo é ignorado |
| Média | Em paisagem, a ilustração do topo tomava quase toda a área útil | Ilustração compacta |
| Baixa | O teclado acionava botões atrás de uma janela aberta | Fundo inativo enquanto há janela |
| Baixa | "Carregar" usava a cópia de reserva sem avisar | Aviso na tela |
| Baixa | Botões de velocidade com 36 px de altura | 44 px (a data quebra em duas linhas em telas de 320 px) |
| Baixa | Botão adulterado no HTML causava erro de navegação | Destinos desconhecidos são ignorados |

Regras, economia, ilustrações (`engine.js`, `data.js`, `art.js`) e formato do salvamento não mudaram.

## Segurança: o que foi tentado

| Tentativa | Resultado |
|---|---|
| Alterar saldo ou preços pelo console | Bloqueada: objetos internos não ficam expostos |
| Editar o saldo direto no salvamento | Recusada: o selo não confere |
| Forjar botões no HTML (comprar sem dinheiro, ids falsos) | Sem efeito |
| HTML ou texto inválido nos campos de valor | Recusado |
| **Refazer o selo depois de ler o código** | **Funciona.** O jogo não percebe |
| **Gravar um salvamento antigo, sem selo** | **Funciona**, mas fica marcado "Importado sem selo" |

## Problemas pendentes

**Exigem um servidor:** impedir as duas trapaças acima, impedir a volta a uma cópia antiga, ter ranking,
salvamento na nuvem, relógio confiável e validação de compras. Detalhes em `SEGURANCA.md`.

**Mantido de propósito:** salvamentos sem selo continuam aceitos para não perder partidas da 2.0.

**Não testado:**
- APK e aparelho Android real, teclado virtual, Safari, Firefox e leitor de tela.
- `npm install`, `npm audit` e a CSP dentro do Capacitor.
- Pela partida real: as quatro maiores empresas, as conquistas acima de R$ 1 milhão, o emprego de motorista,
  os imóveis e veículos mais caros, saldo negativo com venda forçada e cada tipo de evento aleatório.
  (`tests/navegador.py` compra empresas, imóveis e veículos caros com um salvamento preparado.)

## Figma
Não foi usado: não há arquivo de design do jogo, e os ajustes visuais foram pequenos, feitos direto no CSS.
