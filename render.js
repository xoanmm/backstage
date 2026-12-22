// Throwaway prototype for backstage/backstage#37711: renders the same snippets
// with the highlight.js build used by CodeSnippet today and with Prism.
const fs = require('fs');
const path = require('path');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const root = process.env.BACKSTAGE_ROOT;
const rsh15 = path.join(root, 'node_modules/react-syntax-highlighter');
const rsh16 = path.join(root, 'node_modules/swagger-ui-react/node_modules/react-syntax-highlighter');
const dflt = m => (m && m.default) || m;

const LightAsync = dflt(require(`${rsh15}/dist/cjs/light-async`));
const PrismAsyncLight = dflt(require(`${rsh16}/dist/cjs/prism-async-light`));
const Hljs = require(rsh15).default;
const Prism = require(`${rsh16}`).Prism;
const style = (r, p) => dflt(require(`${r}/dist/cjs/styles/${p}`));

// 1. Which fence identifiers each production build can highlight.
const counts = JSON.parse(fs.readFileSync(process.env.FENCES, 'utf8'));
const support = Object.entries(counts).map(([lang, n]) => ({
  lang,
  uses: n,
  hljsLightAsync: !!LightAsync.isSupportedLanguage(lang),
  prismAsyncLight: !!PrismAsyncLight.isSupportedLanguage(lang),
}));
fs.writeFileSync(
  path.join(__dirname, 'support.json'),
  JSON.stringify({ rsh15: require(`${rsh15}/package.json`).version, rsh16: require(`${rsh16}/package.json`).version, support }, null, 2),
);

// 2. Visual comparison.
const snippets = [
  ['yaml', 'yaml', `apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: example-website
  annotations:
    github.com/project-slug: backstage/backstage
spec:
  type: website
  lifecycle: production
  owner: guests`],
  ['json', 'json', `{
  "name": "@backstage/core-components",
  "private": false,
  "scripts": { "build": "backstage-cli package build" },
  "files": ["dist", "!**/*.test.*"]
}`],
  ['bash', 'bash', `#!/usr/bin/env bash
# build and publish
set -euo pipefail
for pkg in packages/*; do
  echo "building \${pkg}" && yarn --cwd "$pkg" build
done`],
  ['typescript', 'tsx', `export function Greeting(props: { name: string }) {
  const [count, setCount] = useState<number>(0);
  return <button onClick={() => setCount(c => c + 1)}>Hello {props.name} {count}</button>;
}`],
  ['go', 'go', `func main() {
\tctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
\tdefer cancel()
\tfmt.Println(run(ctx, os.Args[1:]))
}`],
  ['diff', 'diff', `--- a/package.json
+++ b/package.json
@@ -1,3 +1,3 @@
-  "lodash": "^4.17.21",
+  "lodash": "^4.18.1",
   "minimatch": "^11.0.1"`],
  ['dockerfile', 'docker', `FROM node:24-bookworm-slim
WORKDIR /app
COPY . .
RUN yarn install --immutable
CMD ["node", "packages/backend"]`],
];

const e = React.createElement;
const cell = (Comp, lang, code, st, mode, extra) =>
  renderToStaticMarkup(
    e(Comp, {
      language: lang,
      style: st,
      showLineNumbers: !!extra,
      wrapLines: true,
      lineNumberStyle: { color: mode === 'dark' ? '#8b949e' : '#999' },
      lineProps: n => (extra && n === 2 ? { style: { backgroundColor: mode === 'dark' ? '#256bf3' : '#e6ffed' } } : {}),
      customStyle: { margin: 0, fontSize: 12 },
    }, code),
  );

function page(mode) {
  const hl = style(rsh15, mode === 'dark' ? 'hljs/dark' : 'hljs/docco');
  const cands = mode === 'dark'
    ? [['Prism vscDarkPlus', style(rsh16, 'prism/vsc-dark-plus')], ['Prism oneDark', style(rsh16, 'prism/one-dark')]]
    : [['Prism prism', style(rsh16, 'prism/prism')], ['Prism oneLight', style(rsh16, 'prism/one-light')]];
  const bg = mode === 'dark' ? '#1b1b1b' : '#fff';
  const fg = mode === 'dark' ? '#ddd' : '#111';
  let html = `<!doctype html><meta charset=utf-8><body style="margin:16px;font:13px sans-serif;background:${bg};color:${fg}">`;
  html += `<h3>CodeSnippet candidates, ${mode} theme (react-syntax-highlighter 15.6.6 hljs vs 16.1.0 Prism)</h3>`;
  html += `<table style="width:100%;border-collapse:collapse;table-layout:fixed"><tr><th>highlight.js (today)</th>${cands.map(c => `<th>${c[0]}</th>`).join('')}</tr>`;
  snippets.forEach(([hLang, pLang, code], i) => {
    const lines = i === 0;
    html += `<tr><td colspan=${1 + cands.length} style="padding-top:10px"><b>${hLang}${hLang !== pLang ? ` (Prism name: ${pLang})` : ''}${lines ? ', with line numbers and line 2 highlighted' : ''}</b></td></tr><tr style="vertical-align:top">`;
    html += `<td style="padding:4px">${cell(Hljs, hLang, code, hl, mode, lines)}</td>`;
    cands.forEach(([, st]) => { html += `<td style="padding:4px">${cell(Prism, pLang, code, st, mode, lines)}</td>`; });
    html += '</tr>';
  });
  return html + '</table>';
}
for (const mode of ['light', 'dark']) fs.writeFileSync(path.join(__dirname, `compare-${mode}.html`), page(mode));
console.log('ok');
