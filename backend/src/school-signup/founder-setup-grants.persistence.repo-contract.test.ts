import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';

it('AS-FS4 back-fills once over the replayed chain and admits the sign-up issuer', () => {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(
    process.execPath,
    [join(__dirname, 'founder-setup-grants.persistence-runner.cjs')],
    {
      cwd: root,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        TMPDIR: process.env.TMPDIR,
        BP_SIGNUP_REPO_ROOT: root,
      },
      encoding: 'utf8',
      timeout: 120000,
    },
  );
  expect(output).toContain('PASS backfill:');
  expect(output).toContain('PASS guard:');
  expect(output).toContain('PASS signup:');
}, 130000);
