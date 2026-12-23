import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

it('runs all four shipped lifecycle writers through real Prisma on the replayed migration chain', () => {
  const output = execFileSync(
    process.execPath,
    [join(__dirname, 'lms-evidence-persistence-runner.mjs')],
    {
      cwd: join(__dirname, '../../..'),
      encoding: 'utf8',
      timeout: 300_000,
    },
  );
  expect(output).toMatch(/LMS_EVIDENCE_REPLAY migrations=\d+ failures=0/);
  expect(output).toContain(
    'LMS_EVIDENCE_PERSISTENCE jobs=J183,J186,J188,J189 policy=1 completion=2 measurement=1 media=1 audit_facts=5 replay=identical',
  );
  expect(output).toContain(
    'LMS_UNLOCK_OVERRIDE_PERSISTENCE revoked=locked override=unlocked later_revocation=locked',
  );
  process.stdout.write(output);
}, 310_000);
