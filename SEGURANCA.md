# Relatório de segurança — Meu Primeiro Milhão 2.4.1

Na 2.4, todos os dados novos (personalidade, habilidades, cargos, decisões, consequências agendadas e
concorrentes) passam pela mesma validação rigorosa e pelo mesmo selo. Antes da primeira gravação, o
salvamento 2.3 é copiado intacto para a chave `meuPrimeiroMilhao.save.v23`. O sorteio de cada consequência
fica no salvamento, então recarregar o jogo não muda o resultado.

Nenhum software é 100% seguro. Este jogo roda inteiro no aparelho do jogador e **não tem servidor**:
as proteções barram ataques por conteúdo malicioso, detectam corrupção e edição casual e dificultam
trapaça, mas não impedem alguém com conhecimento técnico de alterar o próprio jogo.

## Falhas encontradas na versão 2.0 (confirmadas com ataques) e corrigidas

| Gravidade | Falha | Correção |
|---|---|---|
| Alta | Um código importado com HTML no nome de um funcionário **executava JavaScript** (XSS) | Validação dos nomes, escape na tela e Content Security Policy |
| Média | O salvamento aceitava valores impossíveis (nível -50, energia 1.000.000.000) | Validação campo a campo |
| Média | Saldo editável pelo console (`Engine.state.money`) e preços alteráveis (`DATA`) | Produção sem objetos globais; catálogo congelado |
| Baixa | Pagar dívida com fração inválida (2x) cobrava o dobro | Fração limitada entre 0 e 1 |

## O que foi protegido

1. **Finanças:** valores não numéricos, infinitos ou negativos são recusados; cada operação é "tudo ou nada"
   (se falhar ou gerar resultado impossível, o estado volta ao anterior); preços, salários, juros e prêmios vêm do catálogo congelado.
2. **Salvamento:** validação de tipos, limites, ids e coerência (turnos, contratações, vagas, valor investido);
   selo HMAC-SHA256; cópia de reserva restaurada automaticamente; o arquivo recusado é guardado, não apagado;
   um estado inválido nunca é gravado por cima de um bom.
3. **Código:** `npm run build` junta, minifica e ofusca os textos; remove `console` e não gera sourcemap.
4. **Web:** CSP sem `unsafe-inline` e sem `eval`, sem acesso à rede (`connect-src 'none'`); no arquivo único,
   só o script e o estilo com o hash exato são executados; importação com limite de tamanho.
5. **Dados:** o jogo não coleta dados pessoais. Nenhuma senha ou token foi encontrado; o build para se detectar um.
6. **Erros:** o jogador vê avisos genéricos, sem pilha nem detalhes internos.
7. **Integridade:** Estatísticas mostra "Verificado" ou "Importado sem selo" (salvamentos antigos).
8. **App Android:** depuração do WebView e logs desligados, conteúdo misto bloqueado (em `capacitor.config.json`).

O valor `SEAL_SALT` em `security.js` **não é uma chave secreta**: não dá acesso a nada e é visível a quem abrir o app.

## Corrigido na versão 2.2

- Uma aba antiga sobrescrevia o progresso mais novo: agora ela pausa e recarrega.
- Com uma janela aberta, o teclado alcançava os botões atrás dela: o resto da tela fica inativo.
- Atrasar o relógio do aparelho congelava o jogo.
- Destinos de navegação forjados no HTML geravam erro: são ignorados.

## Riscos que continuam

- **Forjar um salvamento:** quem ler o código recria o selo. O próprio `tests/navegador.py` faz isso.
- **Voltar no tempo:** reimportar uma cópia antiga, mas válida, desfaz perdas. Não dá para detectar sem servidor.
- **Salvamentos sem selo (versão 2.0 ou anterior):** são aceitos para não perder partidas; passam pela validação
  e ficam marcados, mas podem ter sido editados dentro dos limites.
- **Depuração e apps modificados:** no navegador, as ferramentas de desenvolvedor permitem alterar a memória.
  Um APK pode ser desmontado e reassinado por terceiros. Ofuscação atrasa, não impede.
- **Perda de dados:** limpar os dados do app ou desinstalar apaga o progresso e a reserva. Exporte uma cópia.
- **Backup do Android:** o projeto Android gerado costuma permitir backup do sistema (`android:allowBackup`).
  Desligar dificulta copiar o save, mas o jogador perde o progresso ao trocar de aparelho.

## O que exige um servidor

| Recurso | Por que |
|---|---|
| Economia à prova de trapaça | O servidor precisa guardar o saldo e calcular cada operação, sem confiar no aparelho |
| Ranking, competição, troca entre jogadores | Valores enviados pelo navegador podem ser falsos |
| Compras com dinheiro real | O recibo (Google Play Billing) deve ser validado no servidor |
| Salvamento na nuvem e proteção contra voltar no tempo | Conta, autenticação e número de versão no servidor |
| Relógio confiável (prêmios diários, por exemplo) | A hora do aparelho pode ser mudada |

Como não existe servidor, o item "proteção online" não tinha o que proteger e nenhum foi criado.
Se publicar o jogo em um site, use HTTPS e envie também os cabeçalhos
`Content-Security-Policy: frame-ancestors 'none'` (não funciona pela tag do HTML),
`X-Content-Type-Options: nosniff` e `Strict-Transport-Security`.

## Testes feitos

- `tests/partida_real.py`: partida de R$ 100 até R$ 1 milhão só com cliques (54 verificações).
- `tests/revisao.py`: valores digitados, janelas, relógio, duas abas, nove tamanhos de tela e tentativas de trapaça
  (36 verificações). Confirma também dois limites: selo refeito e arquivo sem selo são aceitos.
- `npm test`: 11 testes, incluindo partidas aleatórias longas para garantir que jogo legítimo nunca é recusado.
- `tests/navegador.py`: `dist/` e o arquivo único em duas telas de celular (Chromium, sem internet):
  funções do jogo, XSS, CSP, código adulterado e restauração da reserva.
- A economia produz resultados idênticos aos da versão 2.0 em uma simulação de 2.000 dias.

## Não testado

- APK e aparelho Android real; Safari e Firefox.
- `npm install` e `npm audit` das dependências do Capacitor (sem acesso a pacotes neste ambiente).
- A CSP dentro do Capacitor. Teste no aparelho o botão voltar e as margens das bordas da tela: em WebViews
  antigos o Capacitor injeta um script que a CSP pode bloquear.
