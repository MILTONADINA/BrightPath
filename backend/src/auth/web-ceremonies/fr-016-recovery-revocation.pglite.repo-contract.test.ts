/**
 * Feature 42 FR-016 (BP-SESSION-REVOKE-001, AC BP-BLUEPRINT-0124-R01-AC-001:
 * "subsequent protected actions on web and native observe the configured
 * revocation scope") and feature 05 FR-003 / edge case "the winner gets one
 * coherent session rotation and all other sessions end", on a real PostgreSQL
 * engine. PGlite runs in a child process because jest cannot load it; see
 * fr-016-recovery-revocation.pglite-runner.cjs for the fixture. The provider
 * is faked only at its HTTP edge and by GoTrue's own session tables.
 */
import { execFileSync } from 'child_process';
import { join } from 'path';
import {
  ALL_SESSIONS_REVOKED_TOKEN,
  allSessionsRevokedToken,
} from '../session-tracking.helper';

const BACKEND = join(__dirname, '../../..');
const RUNNER = join(__dirname, 'fr-016-recovery-revocation.pglite-runner.cjs');

let results: Record<string, string> = {};

beforeAll(() => {
  results = JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      cwd: BACKEND,
      timeout: 280_000,
      maxBuffer: 1 << 20,
    }).toString(),
  ) as Record<string, string>;
}, 300_000);

const proves = (name: string) => () => expect(results[name]).toBe('pass');

describe('FR-016 password recovery ends every other session (PGlite)', () => {
  it.each([
    'claim generation fences stale web cleanup and completion',
    'same-intent overlap on web attempt two preserves the winner',
    'expired native pending claim admits replacement and fences stale writes',
  ])('%s', (name) => proves(name)());
  it(
    'SEC-086 native recovery and setup exclude siblings on the migration schema',
    proves(
      'SEC-086 native recovery and setup exclude siblings on the migration schema',
    ),
  );
  it(
    'INV-SEC-165 sibling lease expiry and consumed-sibling gap are enforced in PostgreSQL',
    proves(
      'INV-SEC-165 sibling lease expiry and consumed-sibling gap are enforced in PostgreSQL',
    ),
  );

  it(
    'INV-SEC-165 concurrent sibling completions call setPassword exactly once',
    proves(
      'INV-SEC-165 concurrent sibling completions call setPassword exactly once',
    ),
  );
  it(
    'FR-016 every pre-recovery session is refused on its next protected request and a native refresh is refused',
    proves(
      'every pre-recovery session is refused on its next protected request and a native refresh is refused',
    ),
  );
  it(
    'FR-016 a provider revoke that fails still leaves the fence holding',
    proves('a provider revoke that fails still leaves the fence holding'),
  );
  it(
    'FR-016 a refresh in flight during recovery ends refused',
    proves('a refresh in flight during recovery ends refused'),
  );
  it(
    'FR-016 the new session after recovery works',
    proves('the new session after recovery works'),
  );
  it(
    'FR-016 a revocation failure before the password change leaves the old password unchanged',
    proves(
      'a revocation failure before the password change leaves the old password unchanged',
    ),
  );
  it(
    'FR-016 a password change failure after the fence leaves no session and the user retries',
    proves(
      'a password change failure after the fence leaves no session and the user retries',
    ),
  );
  it(
    'FR-016 the session the recovered user opens survives a replay of the completed recovery',
    proves(
      'the session the recovered user opens survives a replay of the completed recovery',
    ),
  );
  it(
    'FR-016 recovery clears every trusted device of the identity',
    proves('recovery clears every trusted device of the identity'),
  );
  it(
    'FR-016 a session signed in with the old password during the change ends too',
    proves(
      'a session signed in with the old password during the change ends too',
    ),
  );
});

// In-process half: the product cutoff token the recovery revocation writes. The
// runner ends sessions by this exact natural key, so a change to its shape
// fails here as well as in the PGlite run.
describe('FR-016 revocation cutoff token, in-process (product helper)', () => {
  const TENANT = '40000000-0000-4000-8000-000000000016';

  it('FR-016 the logout-all cutoff without a tenant is the bare sentinel', () => {
    expect(allSessionsRevokedToken(null)).toBe(ALL_SESSIONS_REVOKED_TOKEN);
  });

  it('FR-016 a tenant-scoped cutoff is the sentinel suffixed with the tenant', () => {
    expect(allSessionsRevokedToken(TENANT)).toBe(
      `${ALL_SESSIONS_REVOKED_TOKEN}:${TENANT}`,
    );
  });
});
