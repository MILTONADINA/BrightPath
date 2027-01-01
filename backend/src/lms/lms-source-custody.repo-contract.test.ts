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
    'published material source rewrite',
    'published material file_url rewrite',
    'published material removal',
    'withdrawn material removal',
    'media representation removal',
    'discussion policy rewrite',
    'completion evidence removal',
  ])
    expect(output).toContain(`LMS_CUSTODY_HELD ${held}`);
  for (const allowed of [
    'withdrawal',
    'draft discard',
    'uploader reference change',
    'school removal cascade',
  ])
    expect(output).toContain(`LMS_CUSTODY_ALLOWS ${allowed}`);
  for (const proof of [
    'purge completed=1 excepted=hold',
    'hold released',
    'proof recorded withdrawn recorded',
    'service_role grants',
  ])
    expect(output).toContain(`LMS_GOVERNED_WRITES ${proof}`);
  expect(output).toContain('LMS_CUSTODY_HELD governed record rewrite');
  for (const draft of [
    'LMS_ACCESS_DRAFT stored matched changed=refused',
    'LMS_ACCESS_DRAFT grants',
    'LMS_CUSTODY_HELD access draft rewrite',
    'LMS_CUSTODY_HELD access draft removal',
    'LMS_CUSTODY_HELD access draft truncate',
  ])
    expect(output).toContain(draft);
  process.stdout.write(output);
}, 310_000);
