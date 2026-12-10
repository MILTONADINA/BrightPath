import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const logs = new URL('../docs/evidence/g58-salvage-20261206/', import.meta.url);
mkdirSync(logs, { recursive: true });
const cases = [
  ['r4-generation', 'src/tests/components/unsaved-input/r4-navigation-generation.test.tsx'],
  ['r4-save-generation', 'src/tests/components/unsaved-input/r4-fee-save-race.test.tsx'],
  ['r4-traversal-generation', 'src/tests/components/unsaved-input/UnsavedInputGuard.test.tsx'],
];
for (const [name, test] of cases) {
  const command = [
    '--filter',
    '@brightpath/portal',
    'exec',
    'vitest',
    'run',
    test,
    '--config',
    'vitest.g58-mutation.config.ts',
    '--maxWorkers=2',
    '--reporter=dot',
  ];
  const result = spawnSync('pnpm', command, {
    cwd: root,
    env: { ...process.env, BP_G58_MUTATION: name, DEBUG_PRINT_LIMIT: '1000', NO_COLOR: '1' },
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  const output = stripVTControlCharacters(`${result.stdout ?? ''}${result.stderr ?? ''}`);
  writeFileSync(new URL(`${name}.log`, logs), output);
  assert.equal(result.status, 1, `${name}: expected test failure, got ${result.status}: ${output}`);
  assert.ok(output.includes(`G58_MUTATION_APPLIED ${name} `), `${name}: mutation was not applied`);
  assert.ok(!output.includes('Mutation target drifted'), `${name}: target drift`);
  const summary = output.split('\n').find((line) => /^\s+Tests\s+\d+ failed/.test(line));
  assert.ok(summary, `${name}: no executed test failure`);
  console.log(`R4_MUTATION ${name} exit_code=${result.status} ${summary.trim()}`);
}
console.log('R4_MUTATIONS_VERIFIED exit_code=0');
