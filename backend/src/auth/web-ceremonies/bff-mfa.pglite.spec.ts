import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

it('BFF provider TOTP, PostgreSQL assurance and MFA guard compose with expiry and revocation fences', () => {
  const output = execFileSync(
    process.execPath,
    [resolve(__dirname, 'bff-mfa.pglite-runner.cjs')],
    {
      cwd: resolve(__dirname, '../../..'),
      env: {
        PATH: process.env.PATH,
        TS_NODE_COMPILER_OPTIONS: JSON.stringify({ module: 'commonjs' }),
      },
      timeout: 45000,
    },
  );
  const results: string[] = JSON.parse(output.toString());
  expect(results).toHaveLength(17);
}, 50000);
