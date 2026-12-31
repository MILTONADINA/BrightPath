import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';

it('INV-TENANCY-030 the sign-up tables are closed to browser roles and one provider payment opens one school', () => {
  const root = resolve(__dirname, '../../..');
  const output = execFileSync(
    process.execPath,
    [join(__dirname, 'signup-tables.persistence-runner.cjs')],
    {
      cwd: root,
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        TMPDIR: process.env.TMPDIR,
        BP_SIGNUP_REPO_ROOT: root,
      },
      encoding: 'utf8',
      timeout: 180000,
    },
  );
  for (const line of [
    'PASS browser roles: 23 tables, no read, write or PUBLIC grant',
    'PASS service path: insert, update, read and audit as service_role',
    'PASS one payment one school: second school refused with nothing written; another merchant account accepted',
    'PASS payment history: no update, delete or truncate',
    'PASS tenant rows: two tenants stored, a browser role reads none',
    'PASS one trial per tenant: the row is keyed per school and a second trial is refused',
  ])
    expect(output).toContain(line);
  process.stdout.write(output);
}, 200000);
