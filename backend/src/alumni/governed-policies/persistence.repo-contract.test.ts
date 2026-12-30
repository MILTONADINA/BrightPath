import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

it('J173/J176 whole-chain creator/readback, exact response handoff, rollback and history protections', () => {
  const root = resolve(__dirname, '../../../..');
  const output = execFileSync(
    process.execPath,
    [resolve(__dirname, 'persistence-proof.mjs'), root],
    {
      cwd: root,
      encoding: 'utf8',
      timeout: 240_000,
      maxBuffer: 2_000_000,
    },
  );
  expect(output).toContain('PASS alumni persistence:');
  process.stdout.write(output);
}, 250_000);
