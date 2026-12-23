/**
 * Feature 21 FR-016 / US-21.5: every write of the account status transition,
 * replayed against the whole committed migration chain on a real PostgreSQL
 * engine. See identity-account-status.pglite-runner.cjs. It reads supabase/
 * and scripts/, so it is a repo-contract test (gate [84]).
 */
import { execFileSync } from 'child_process';
import { join } from 'path';

const BACKEND = join(__dirname, '../..');
const RUNNER = join(__dirname, 'identity-account-status.pglite-runner.cjs');

let results: Record<string, string> = {};

beforeAll(() => {
  results = JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      cwd: BACKEND,
      timeout: 560_000,
      maxBuffer: 1 << 20,
    }).toString(),
  ) as Record<string, string>;
}, 600_000);

describe('FR-016 account status transition on the migration schema (PGlite)', () => {
  it.each([
    'the status events table refuses an account with no principal record',
    'an allowed edge changes that account and ends only its sessions',
    'the audit row and the chained fact carry ids and codes only',
    'a replay answers the same and writes once, another request is refused',
    'an account of another tenant is not found and untouched',
    'a restricted account cannot reactivate itself by an upper-case id',
    'a failed audit write rolls back status, sessions, outbox and notice',
    'a status that changed after the read writes nothing',
    'the final tenant owner cannot be suspended',
    'an owner who cannot act does not count as a remaining owner',
    'an account with a role row in another tenant answers like one held here only',
    'an account with a canonical grant in another tenant answers like one held here only',
    'no account reactivates itself by a hyphenless or braced id',
    'no account changes its own status on any edge',
    'a hyphenless subject id still queues a provider revoke the drain can read',
    'other spellings of the actor and intent ids replay the same request',
    'a school administrator suspends a teacher grant holder',
    'a school administrator suspends a finance_preparer grant holder',
    'a school administrator suspends a finance_approver grant holder',
    'without the canonical grant the refusal is stable and names no role',
    'the last active school administrator cannot be suspended',
    'a platform operator may contain a second school administrator',
    'a grant-only school administrator suspends a teacher',
    'an active owner of another tenant is no successor',
    'an owner row whose profile is in another tenant is no successor',
    'an owner of another tenant only is not this tenant owner',
    'no school or role of another tenant is read back',
    'a revoked grant does not raise the ceiling',
    'every role and grant write locks the identity row in the database',
  ])('%s', (name) => {
    expect(results[name]).toBe('pass');
  });
});
