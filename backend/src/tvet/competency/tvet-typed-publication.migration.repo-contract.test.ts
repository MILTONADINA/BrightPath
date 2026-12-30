import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

it('J160/J162 migration types the publication keys and the replay digest, and refuses a row it cannot type', () => {
  const root = resolve(__dirname, '../../../..');
  const output = execFileSync(
    process.execPath,
    [resolve(__dirname, 'tvet-typed-publication.migration-proof.mjs'), root],
    { cwd: root, encoding: 'utf8', timeout: 240_000, maxBuffer: 2_000_000 },
  );
  expect(output).toContain('PASS tvet typed publication:');
  process.stdout.write(output);
}, 250_000);
