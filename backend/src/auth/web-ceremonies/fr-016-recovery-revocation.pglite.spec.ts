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
