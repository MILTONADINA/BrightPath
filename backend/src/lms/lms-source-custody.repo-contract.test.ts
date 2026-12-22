/** AC3 and AC7: database custody and the grant check on the committed chain. */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

it('retains referenced LMS sources and refuses a revoked grant through real Prisma SQL', () => {
  const output = execFileSync(
    process.execPath,
    [join(__dirname, 'lms-source-custody-runner.mjs')],
    { cwd: join(__dirname, '../..'), encoding: 'utf8', timeout: 300_000 },
  );
  expect(output).toContain(
    'LMS_GRANT_CHECK held=NAMED_APPROVER future_dated_revocation=refused',
  );
  for (const held of [
    'governance source reference',
    'governance version removal',
    'access policy rewrite',
    'access policy removal',
    'measurement rewrite',
    'measurement removal',
  ])
    expect(output).toContain(`LMS_CUSTODY_HELD ${held}`);
  process.stdout.write(output);
}, 310_000);
