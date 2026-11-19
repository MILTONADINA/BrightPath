// Moved from backend/src/auth/web-ceremonies/bff-mfa.pglite.spec.ts (INV-VERIFY-010): the
// PGlite runner applies supabase/migrations SQL, which the canonical backend receipt never
// mounts. The assertion is verbatim; __dirname is pinned to the original spec directory so
// every relative path resolves unchanged. Enforced under INV-VERIFY-010 gate [83].
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { expect, it } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/auth/web-ceremonies");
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
  const results = JSON.parse(output.toString());
  expect(results).toHaveLength(17);
}, 50000);
