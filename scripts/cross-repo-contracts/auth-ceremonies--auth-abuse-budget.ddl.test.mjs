// Moved from the G3.5 PGlite proof (backend/src/auth-ceremonies/auth-abuse-budget.pglite.spec.ts,
// INV-SEC-083 / INV-VERIFY-010): the backend-only receipt mount has no
// supabase/migrations, so the spec replays AUTH_ABUSE_BUDGET_DDL from its helper
// and this contract pins that helper text to the committed migration.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { join } from 'node:path';
import { migration, REPO } from './repo.mjs';

const helper = readFileSync(
  join(REPO, 'backend/src/auth-ceremonies/auth-abuse-budget.pglite-ddl.helper.ts'),
  'utf8'
);

describe('G3.5 auth_abuse_budgets DDL replayed by the PGlite proof', () => {
  it('the helper DDL is a verbatim copy of the committed auth_abuse_budgets migration text', () => {
    const match = /export const AUTH_ABUSE_BUDGET_DDL = `([\s\S]*?)`;/.exec(helper);
    assert.ok(match, 'AUTH_ABUSE_BUDGET_DDL export not found in the helper');
    const ddl = match[1];
    assert.ok(
      migration('20261110124434_05_auth_ceremonies.sql').includes(ddl),
      'the auth_abuse_budgets DDL in the helper no longer matches the migration'
    );
  });
});
