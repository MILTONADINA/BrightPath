/**
 * INV-TENANCY-029 (feature-14 FR-008): the values LMS code and SQL decide from
 * are typed columns and child rows, on the committed chain and real Prisma SQL.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

let output = '';
beforeAll(() => {
  output = execFileSync(
    process.execPath,
    [join(__dirname, 'lms-typed-storage-runner.mjs')],
    { cwd: join(__dirname, '../..'), encoding: 'utf8', timeout: 300_000 },
  );
}, 310_000);

it.each(['access policy', 'governed records', 'governance versions'])(
  '%s: no JSON column, typed round trip and refusals',
  (table) => {
    expect(output).toContain(`LMS_TYPED_OK ${table}`);
  },
);
