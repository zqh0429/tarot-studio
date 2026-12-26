import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { build, transform } from 'esbuild';

// Only public runtime assets belong in dist/. Keep unbundled sources & internal docs out.
const entries = ['art', 'vendor', 'data'];
rmSync('dist', { recursive: true, force: true });
for (const entry of entries) {
  cpSync(entry, 'dist/' + entry, {
    recursive: true,
    filter: (file) => !file.split('/').at(-1).startsWith('.'),
  });
}

const html = readFileSync('index.html', 'utf8');
const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)" \/>/g)];
const deferredSet = new Set([
  './src/features/letter/letter.css',
  './src/features/astrology/cosmos.css',
  './src/features/tarot/reading-ai.css',
  './src/features/tableau/tableau.css',
  './src/features/answers/answers.css',
]);
const coreSheets = sheets.map((m) => m[1]).filter((href) => !deferredSet.has(href));
const deferredSheets = sheets.map((m) => m[1]).filter((href) => deferredSet.has(href));

const options = {
  bundle: true,
  minify: true,
  target: 'es2020',
  outdir: 'dist',
  write: true,
  metafile: true,
};

// 1) Code-split ESM build: tiny critical entry + on-demand immutable feature chunks.
const script = await build({
  ...options,
  entryPoints: ['src/main.js'],
  entryNames: 'arcana-[hash]',
  chunkNames: 'chunk-[hash]',
  splitting: true,
  format: 'esm',
});

// 2) Split CSS into critical first-screen styles vs non-blocking secondary view/dialog styles.
const coreCssBuild = await build({
  ...options,
  entryNames: 'arcana-core-[hash]',
  stdin: {
    contents: coreSheets.map((s) => `@import "${s}";`).join('\n'),
    loader: 'css',
    resolveDir: process.cwd(),
  },
  external: ['#*', '/art/*'],
  loader: { '.woff2': 'file' },
});
const viewsCssBuild = await build({
  ...options,
  entryNames: 'arcana-views-[hash]',
  stdin: {
    contents: deferredSheets.map((s) => `@import "${s}";`).join('\n'),
    loader: 'css',
    resolveDir: process.cwd(),
  },
  external: ['#*', '/art/*'],
  loader: { '.woff2': 'file' },
});

// 3) Inline ultra-small critical boot CSS so the full-screen Mucha drawn opening renders on Frame 1.
const criticalBoot = await transform(
  `
  :root{color-scheme:light;--bg:#f5e2dc;--panel:#fff7f0;--text:#472336;--muted:#76505c;--gold:#852e49;--foil:#efcaae;--back-ink:#693047;--gilt:#b4854c;--gilt-soft:#b4854c66;--gilt-glow:#e8c78a44;--back-art:url("/art/back-rose.webp")}
  :root[data-tone="blue"]{--bg:#dae7f1;--panel:#f4f9fc;--text:#1c3553;--muted:#475f79;--gold:#254e79;--foil:#c8e0f3;--back-ink:#163862;--gilt:#9c8656;--gilt-soft:#8d7c5866;--gilt-glow:#c8ddef48;--back-art:url("/art/back-blue.webp")}
  :root[data-tone="sand"]{--bg:#efe2ca;--panel:#fff9ec;--text:#512e1d;--muted:#79553b;--gold:#903f15;--foil:#ffdb9f;--back-ink:#8b401e;--gilt:#a97631;--gilt-soft:#a976316e;--gilt-glow:#f5ce8a52;--back-art:url("/art/back-sand.webp")}
  body{margin:0;background:var(--bg);color:var(--text)}
  .hidden{display:none!important}
  #cover{position:fixed;inset:0;z-index:900;display:grid;place-items:center;background:radial-gradient(circle 280px at 50% 44%,var(--gilt-glow),transparent 74%),radial-gradient(ellipse,var(--panel),var(--bg) 80%);transition:opacity .48s ease,transform .52s ease}
  #cover.leaving{opacity:0;transform:scale(1.028);pointer-events:none}
  #cover.gone{display:none!important}
  #cover .muchaArch{position:absolute;inset:18px;width:calc(100% - 36px);height:calc(100% - 36px);max-width:720px;margin:auto;pointer-events:none;opacity:.78}
  #cover .muchaCenter{position:relative;z-index:2;display:grid;justify-items:center;gap:22px;padding:20px}
  #cover .muchaMedallion{position:relative;width:min(72vw,44svh,320px);aspect-ratio:1;display:grid;place-items:center}
  #cover .muchaHalo{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
  #cover .inkLine{stroke:var(--gilt);stroke-width:1.15;stroke-linecap:round;stroke-dasharray:100;stroke-dashoffset:100;animation:muchaDraw 1.3s cubic-bezier(.32,.04,.2,1) forwards}
  #cover .haloOrbit{stroke:var(--gilt);stroke-opacity:.45;stroke-width:.95}
  #cover .inkFill{fill:var(--gilt);opacity:.82}
  #cover .coverCards{width:37%;max-width:122px;aspect-ratio:18/31;position:relative}
  #cover .coverCards i{position:absolute;inset:0;border-radius:5%;background:var(--back-art) center/100% 100%;background-color:var(--back-ink);outline:1px solid var(--foil);outline-offset:-1px}
  #cover .coverCards i:first-child{transform:translateX(-40%) rotate(-19deg)}
  #cover .coverCards i:nth-child(2){transform:translateX(40%) rotate(19deg)}
  #cover .coverCards i:last-child{top:-5%;bottom:5%}
  #cover .coverBrand{text-align:center;display:grid;gap:6px}
  #cover em{font:italic clamp(40px,8vw,68px)/1 Georgia,serif;color:var(--text)}
  #cover .coverMotto{font:500 11px/1.3 Georgia,serif;letter-spacing:.34em;color:var(--gilt)}
  #cover .coverProgress{width:min(64vw,240px);display:grid;gap:8px;text-align:center}
  #cover .coverTrack{height:2px;width:100%;background:#b4854c38;border-radius:2px;overflow:hidden}
  #cover #coverFill{display:block;width:100%;height:100%;background:var(--gold);transform-origin:left center;transform:scaleX(.14)}
  #cover #coverStatus{font:italic 13px/1.4 Georgia,serif;color:var(--muted)}
  @keyframes muchaDraw{to{stroke-dashoffset:0}}
`,
  { loader: 'css', minify: true },
);

function findEntryJs(result) {
  const entry = Object.entries(result.metafile.outputs).find(
    ([path, meta]) => path.endsWith('.js') && meta.entryPoint === 'src/main.js',
  );
  return './' + basename(entry[0]);
}
function findCss(result) {
  return (
    './' + basename(Object.keys(result.metafile.outputs).find((path) => path.endsWith('.css')))
  );
}

const js = findEntryJs(script);
const coreCss = findCss(coreCssBuild);
const viewsCss = findCss(viewsCssBuild);

// Preload only direct static chunk imports of the entry module to avoid waterfall latency.
const entryMeta = Object.values(script.metafile.outputs).find(
  (meta) => meta.entryPoint === 'src/main.js',
);
const directChunks = (entryMeta?.imports || [])
  .filter((imp) => imp.kind === 'import-statement')
  .map((imp) => `<link rel="modulepreload" href="./${basename(imp.path)}" />`)
  .join('');

const headAssets = [
  `<style>${criticalBoot.code.trim()}</style>`,
  `<link id="viewsCss" rel="stylesheet" href="${viewsCss}" media="print" onload="this.media='all'" />`,
  `<noscript><link rel="stylesheet" href="${viewsCss}" /></noscript>`,
  `<link rel="stylesheet" href="${coreCss}" />`,
  `<link rel="modulepreload" href="${js}" />`,
  directChunks,
].join('');

let page = html.replace('./src/main.js', js);
for (const [i, match] of sheets.entries()) {
  page = page.replace(match[0], i === 0 ? headAssets : '');
}
// Safely collapse inter-tag indentation outside script/style/textarea blocks.
page = page.replace(/>\s*\n\s*</g, '><').trim() + '\n';

writeFileSync('dist/index.html', page);
writeFileSync(
  'dist/_headers',
  [
    '/arcana-*.js',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/chunk-*.js',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/arcana-*.css',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/*.woff2',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/art/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=86400',
    '/vendor/*',
    '  Cache-Control: public, max-age=604800, stale-while-revalidate=86400',
    '/data/*',
    '  Cache-Control: public, max-age=3600, stale-while-revalidate=86400',
    '/',
    '  Cache-Control: public, max-age=0, must-revalidate',
    '/index.html',
    '  Cache-Control: public, max-age=0, must-revalidate',
    '',
  ].join('\n'),
);
console.log('Static site ready in dist/', js, coreCss, viewsCss);
