import { copyFileSync } from 'node:fs';

// Preserve the public download and fallback URLs used by existing deployments.
for (const file of ['cards.json', 'waite.json']) {
  copyFileSync('data/' + file, file);
}
