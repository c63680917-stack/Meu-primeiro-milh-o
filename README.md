# Meu Primeiro Milhão — versão 2.4.1

Jogo em HTML, CSS e JavaScript, sem bibliotecas nem imagens externas. Funciona sem internet.

## Testar no celular sem gerar APK
Abra `MeuPrimeiroMilhao-arquivo-unico.html` no navegador.

## Gerar o APK (computador com Node 24+ e Android Studio 2026.1.4+)
Na pasta do projeto, com internet para baixar os pacotes:

    npm install
    npm test                # regras, proteções e sistemas da 2.4
    npm run test:navegador  # opcional: partida completa no Chromium (requer Python + Playwright)
    npm run android:add     # só na primeira vez
    npm run android:sync
    npm run android:open

O app usa a pasta `dist/` (versão minificada e ofuscada). Edite sempre em `www/`.
No Android Studio, use o menu Build para gerar o APK.
Depois de mudar algo em `www/`, rode `npm run android:sync`: ele gera `dist/` de novo.

### Se você JÁ tem um projeto Capacitor deste jogo
Copie a pasta `dist/` para a pasta web do seu projeto (`webDir`), instale o botão voltar (`npm install @capacitor/app`)
e rode `npx cap sync android`. Mantenha o seu `appId`: se ele mudar, o Android trata como outro app.
Em projetos com Capacitor 8 ou mais novo, copie também `plugins`, `android` e `loggingBehavior` de `capacitor.config.json`.

### Ícone do app
`resources/icon.png` (1024 px) e `resources/splash.png` (2732 px) podem ser usados em
Android Studio (New > Image Asset) ou com a ferramenta `@capacitor/assets`.

## O que há de novo na 2.4
- Negócios > Equipe: personalidade, quatro áreas de habilidade, treinos, promoções, cargos e gerente automático.
- Negócios > Mercado: decisões com custos e riscos à vista, concorrentes e estratégia de preços.
- Mais empregos, cursos, empresas avançadas e conquistas. Detalhes em `RELATORIO-2.4.md`.

## Estrutura
    www/index.html       página
    www/css/style.css    visual e responsividade
    www/js/data.js       conteúdo: empregos, empresas, imóveis, veículos, ativos, conquistas
    www/js/security.js   validação, selo de integridade e armazenamento
    www/js/engine.js     regras da economia
    www/js/art.js        ícones, retratos e cenários em SVG
    www/js/tour.js       tutorial de primeiro acesso (guia e destaques)
    www/js/script.js     telas, navegação, salvamento e relógio
    www/fonts/           Poppins (licença SIL Open Font License, registrada nos próprios arquivos)
    tools/build.js       gera dist/ e o HTML de arquivo único
    tests/               testes de segurança (Node) e no navegador (Python + Playwright)
    CHANGELOG.md         o que mudou em cada versão
    dist/                versão de produção, gerada; não edite

Veja `SEGURANCA.md` para o relatório de segurança.

## Onde fica cada função
- Início: saldo, patrimônio, meta, renda, despesas, gráfico, composição e movimentações
- Trabalho: empregos; evolução e cursos
- Negócios: empresas (melhorar e vender), equipe, compra e mercado (decisões, concorrentes, preços)
- Patrimônio: imóveis, veículos, investimentos e banco (poupança e extrato)
- Mais: empréstimos, conquistas, estatísticas, configurações e Tutorial e Ajuda

## Tutorial
Aparece sozinho só para quem ainda não tem salvamento. Pode ser pulado, continua de onde parou e pode ser
revisto em Mais > Tutorial e Ajuda ou em Configurações. O andamento fica em uma chave própria, fora do salvamento.

## Progresso salvo
Salvamento automático no próprio aparelho. Para levar uma partida do navegador para o APK,
use Mais > Configurações > Exportar e, no app, Importar.
