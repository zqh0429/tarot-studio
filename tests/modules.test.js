import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

test('browser modules are reachable from the entry point without circular imports', () => {
  const visited = new Set();
  const active = new Set();
  function visit(path) {
    assert.ok(!active.has(path), [...active, path].join(' → '));
    if (visited.has(path)) return;
    active.add(path);
    const code = readFileSync(path, 'utf8');
    for (const [, file] of code.matchAll(
      /(?:^import\s+(?:[^;]*?\sfrom\s+)?|\bimport\s*\(\s*)['"]([^'"]+)['"]/gm,
    )) {
      assert.ok(file.startsWith('.'), 'Use relative paths for native modules in ' + path);
      visit(join(dirname(path), file));
    }
    active.delete(path);
    visited.add(path);
  }
  visit('src/main.js');
  const files = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js'));
  assert.deepEqual(visited, new Set(files.map((file) => join('src', file))));
});
