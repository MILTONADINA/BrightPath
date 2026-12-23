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
    'an account with a role row in another tenant is refused',
    'an account with a canonical grant in another tenant is refused',
  ])('%s', (name) => {
    expect(results[name]).toBe('pass');
  });
});
