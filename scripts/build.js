import { cpSync, rmSync } from 'node:fs';

// Only these paths belong in the public site. Keep internal material outside them.
const entries = ['index.html', 'src', 'art', 'vendor', 'data', 'cards.json', 'waite.json'];
rmSync('dist', { recursive: true, force: true });
for (const entry of entries) {
  cpSync(entry, 'dist/' + entry, {
    recursive: true,
    filter: (file) => !file.split('/').at(-1).startsWith('.'),
  });
}


// Ship one fingerprinted module and stylesheet, retaining the unbundled dev entry.
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { build } from 'esbuild';

const html = readFileSync('index.html', 'utf8');
const sheets = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)" \/>/g)];
const options = {
  bundle:true, minify:true, target:'es2020', outdir:'dist', entryNames:'arcana-[hash]',
  write:true, metafile:true,
};
const script = await build({...options, entryPoints:['src/main.js'], format:'esm'});
const styles = await build({...options,
  stdin:{contents:sheets.map(m=>`@import "${m[1]}";`).join('\n'), loader:'css', resolveDir:process.cwd()},
  external:['#*','/art/*'], loader:{'.woff2':'file'},
});
function asset(result, suffix) {
  return './'+basename(Object.keys(result.metafile.outputs).find(path=>path.endsWith(suffix)));
}
const js = asset(script,'.js');
const css = asset(styles,'.css');
let page = html.replace('./src/main.js',js);
for (const [i,match] of sheets.entries()) {
  page=page.replace(match[0],i===0 ? `<link rel="stylesheet" href="${css}" />
    <link rel="modulepreload" href="${js}" />` : '');
}
writeFileSync('dist/index.html',page);
writeFileSync(
  'dist/_headers',
  [
    '/arcana-*.js',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/arcana-*.css',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/great-vibes-*.woff2',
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
console.log('Static site ready in dist/', js, css);
