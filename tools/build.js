'use strict';
/*
 * Gera a versão de produção em dist/ (usada pelo Capacitor) e o HTML de arquivo único.
 *  1. procura segredos esquecidos no código público
 *  2. junta os scripts em um único escopo fechado (nada fica acessível pelo console)
 *  3. minifica com esbuild (nomes curtos, sem console, sem sourcemap)
 *  4. ofusca os textos com acorn
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const esbuild = require('esbuild');
const acorn = require('acorn');

const root = path.join(__dirname, '..');
const www = path.join(root, 'www');
const dist = path.join(root, 'dist');
const read = f => fs.readFileSync(path.join(www, f), 'utf8');
const SCRIPTS = ['data', 'security', 'engine', 'art', 'tour', 'script'];

/* ---------- 1. segredos ---------- */
const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bAKIA[0-9A-Z]{16}\b/, /\bAIza[0-9A-Za-z_-]{35}\b/, /\bsk[-_](live|test|proj|ant)[-_][\w-]{10,}/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bxox[baprs]-[\w-]{10,}/, /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/,
  /(password|senha|secret|token|api[_-]?key|private[_-]?key)["']?\s*[:=]\s*["'][^"']{6,}["']/i
];
function scan(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) scan(file);
    else if (/\.(js|html|css|json)$/.test(entry.name)) {
      const hit = SECRETS.find(r => r.test(fs.readFileSync(file, 'utf8')));
      if (hit) throw new Error(`Possível segredo em ${path.relative(root, file)} (${hit}). Remova antes de publicar.`);
    } else if (/(^\.env|\.(pem|key|jks|keystore|p12)$)/.test(entry.name)) throw new Error('Arquivo sensível dentro de www: ' + entry.name);
  }
}

/* ---------- 4. ofuscação de textos ---------- */
function obfuscate(code) {
  const found = [];
  (function walk(node, parent, key) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'Literal' && typeof node.value === 'string' && node.value.length > 2) {
      const isKey = key === 'key' && !parent.computed;
      const isDirective = parent.type === 'ExpressionStatement' && parent.directive !== undefined;
      if (!isKey && !isDirective) found.push(node);
    }
    for (const k of Object.keys(node)) {
      const child = node[k];
      if (Array.isArray(child)) child.forEach(c => walk(c, node, k));
      else if (child && typeof child === 'object') walk(child, node, k);
    }
  })(acorn.parse(code, { ecmaVersion: 'latest' }), null, '');

  const xor = 1 + crypto.randomInt(250);
  const table = [...new Set(found.map(n => n.value))].sort(() => crypto.randomInt(3) - 1);
  const encoded = table.map(t => Buffer.from(Buffer.from(t, 'utf8').map(b => b ^ xor)).toString('base64'));
  let out = code;
  found.sort((a, b) => b.start - a.start).forEach(n => { out = out.slice(0, n.start) + `(_$s(${table.indexOf(n.value)}))` + out.slice(n.end); });
  const decoder = `const _$d=${JSON.stringify(encoded)},_$c=[];function _$s(i){return _$c[i]??(_$c[i]=new TextDecoder().decode(Uint8Array.from(atob(_$d[i]),c=>c.charCodeAt(0)^${xor})))}`;
  return `(()=>{"use strict";${decoder}${out}})();`;
}

function build() {
  scan(www);
  const source = SCRIPTS.map(n => read(`js/${n}.js`).replace(/^'use strict';/, '')).join('\n;\n');
  const minified = esbuild.transformSync(`(()=>{\n${source}\n})();`, {
    minify: true, target: 'chrome80', charset: 'utf8', legalComments: 'none', drop: ['console', 'debugger']
  }).code;
  const app = obfuscate(minified);
  acorn.parse(app, { ecmaVersion: 'latest' }); // falha aqui se a saída for inválida
  const css = esbuild.transformSync(read('css/style.css'), { loader: 'css', minify: true, charset: 'utf8' }).code;

  let html = read('index.html');
  const tags = SCRIPTS.map(n => `<script src="js/${n}.js"></script>`);
  if (!tags.every(t => html.includes(t))) throw new Error('index.html não lista todos os scripts esperados.');
  html = html.replace(tags[0], '<script src="js/app.js"></script>');
  tags.slice(1).forEach(t => { html = html.replace(new RegExp('\\s*' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), ''); });

  fs.rmSync(dist, { recursive: true, force: true });
  for (const d of ['js', 'css', 'fonts']) fs.mkdirSync(path.join(dist, d), { recursive: true });
  fs.writeFileSync(path.join(dist, 'index.html'), html);
  fs.writeFileSync(path.join(dist, 'js', 'app.js'), app);
  fs.writeFileSync(path.join(dist, 'css', 'style.css'), css);
  for (const f of fs.readdirSync(path.join(www, 'fonts'))) fs.copyFileSync(path.join(www, 'fonts', f), path.join(dist, 'fonts', f));

  /* arquivo único: a CSP libera apenas exatamente este script e este estilo, pelo hash */
  const hash = t => `'sha256-${crypto.createHash('sha256').update(t, 'utf8').digest('base64')}'`;
  const inlineCss = css.replace(/url\(["']?\.\.\/fonts\/([\w.-]+)["']?\)/g, (m, f) => `url(data:font/woff;base64,${fs.readFileSync(path.join(www, 'fonts', f)).toString('base64')})`);
  const inlineApp = app.replace(/<\/(script)/gi, '<\\/$1');
  const single = html
    .replace("script-src 'self'", `script-src ${hash(inlineApp)}`)
    .replace("style-src 'self'", `style-src ${hash(inlineCss)}`)
    .replace("font-src 'self'", 'font-src data:')
    .replace('<link rel="stylesheet" href="css/style.css">', () => `<style>${inlineCss}</style>`)
    .replace('<script src="js/app.js"></script>', () => `<script>${inlineApp}</script>`);
  fs.writeFileSync(path.join(root, 'MeuPrimeiroMilhao-arquivo-unico.html'), single);
  console.log(`Produção gerada: dist/ (app.js ${(app.length / 1024).toFixed(0)} KB) e MeuPrimeiroMilhao-arquivo-unico.html`);
}

build();
