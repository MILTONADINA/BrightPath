import assert from 'node:assert/strict';
import test from 'node:test';
import * as prettier from 'prettier';

for (const [filepath, source] of [
  ['apps/portal/src/App.tsx', 'export const marker = <span />;\n'],
  ['docs/evidence/fixq-hygiene-20261129.md', '# Formatting probe\n'],
]) {
  test(`a:34 root Prettier configuration loads for ${filepath}`, async () => {
    const config = await prettier.resolveConfig(filepath);
    assert.equal(await prettier.check(source, { ...config, filepath }), true);
  });
}
