import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';

it('replays the complete migration chain and exercises the founder persistence boundary', () => {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(
    process.execPath,
    [join(__dirname, 'school-signup.persistence-runner.cjs')],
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
  expect(output).toMatch(/substrate_failures=0 new_migration_failures=0/);
  expect(output).toContain(
    'PASS persistence: real chain writes, eight rollback boundaries, replay, group leaf, recorded decision, scoped grants, immutable policy and RLS',
  );
  process.stdout.write(output);
}, 130000);
