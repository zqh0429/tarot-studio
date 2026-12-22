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
console.log('Static site ready in dist/');
