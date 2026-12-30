#!/usr/bin/env node
// Real loader-only mutations. The passing source tree is never rewritten.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const proofs = [
  ['r3-fee', 'src/tests/components/unsaved-input/r3-independent-fee-page.test.tsx', 1],
  ['r3-revoke', 'src/tests/pages/admin/role-grants/r3-independent-revoke.test.tsx', 2],
  ['r3-action', 'src/tests/components/unsaved-input/r3-independent-probes.test.tsx', 1],
  ['r3-notice', 'src/tests/components/unsaved-input/r3-independent-probes.test.tsx', 1],
  ['r3-sibling', 'src/tests/pages/admin/role-grants/r3-independent-revoke.test.tsx', 1],
  ['r3-correction', 'src/tests/pages/finance/g58-correction-source-replacement.test.tsx', 1],
];
for (const [mutation, suite, targetCount] of proofs) {
  const args = [
    '--filter',
    '@brightpath/portal',
    'exec',
    'vitest',
    'run',
    '--no-coverage',
    '--maxWorkers=2',
    suite,
    '--config',
    'vitest.g58-mutation.config.ts',
    '--reporter=verbose',
  ];
  console.log(`R3_MUTATION_COMMAND BP_G58_MUTATION=${mutation} pnpm ${args.join(' ')}`);
  const result = spawnSync('pnpm', args, {
    encoding: 'utf8',
    env: { ...process.env, BP_G58_MUTATION: mutation },
    maxBuffer: 16 * 1024 * 1024,
  });
  const log = result.stdout + result.stderr;
  writeFileSync(`docs/evidence/g58-salvage-20261206/${mutation}-mutation.log`, log);
  const applied = [
    ...new Set(
      log.split('\n').filter((line) => line.startsWith(`G58_MUTATION_APPLIED ${mutation} `))
    ),
  ];
  applied.forEach((line) => console.log(line));
  const summary = log.split('\n').find((line) => /^\s*Tests\s+\d+ failed/.test(line));
  if (
    result.error ||
    result.status !== 1 ||
    applied.length !== targetCount ||
    !summary ||
    log.includes('Mutation target drifted:')
  ) {
    console.error(log);
    throw new Error(
      `Mutation proof invalid: ${mutation}, exit=${result.status}, applied=${applied.length}`
    );
  }
  console.log(`R3_MUTATION ${mutation} exit_code=${result.status} ${summary.trim()}`);
}
const suites = proofs.map(([, suite]) => suite);
const args = [
  '--filter',
  '@brightpath/portal',
  'exec',
  'vitest',
  'run',
  '--no-coverage',
  '--maxWorkers=2',
  ...suites,
  '--reporter=verbose',
];
console.log(`R3_RESTORED_COMMAND pnpm ${args.join(' ')}`);
const restored = spawnSync('pnpm', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const log = restored.stdout + restored.stderr;
writeFileSync('docs/evidence/g58-salvage-20261206/r3-restored.log', log);
const summary = log.split('\n').find((line) => /^\s*Tests\s+\d+ passed/.test(line));
if (restored.error || restored.status !== 0 || !summary) {
  console.error(log);
  throw new Error(`Restored run failed: exit=${restored.status}`);
}
console.log(`R3_RESTORED exit_code=${restored.status} ${summary.trim()}`);
