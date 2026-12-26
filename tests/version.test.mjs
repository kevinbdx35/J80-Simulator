// Le numéro de version est le même partout, et chaque version est décrite.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('la version publiée est en tête du journal et dans le verrou npm', () => {
  const { version } = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  assert.equal(read('CHANGELOG.md').match(/^## (\S+)/m)[1], version);
  assert.deepEqual([lock.version, lock.packages[''].version], [version, version]);
});
