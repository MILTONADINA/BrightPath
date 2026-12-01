/**
 * Follow-ups of the FR-016 recovery revocation verification on a real
 * PostgreSQL engine; see fr-016-recovery-followups.pglite-runner.cjs for the
 * fixture and docs/evidence/recovery-revocation-20261128.md ("Follow-ups")
 * for the record.
 */
import { execFileSync } from 'child_process';
import { join } from 'path';
import { sessionAuthenticatedAtOrBeforeCutoff } from '../session-tracking.helper';

const BACKEND = join(__dirname, '../../..');
const RUNNER = join(__dirname, 'fr-016-recovery-followups.pglite-runner.cjs');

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

const CASES = [
  'R1 provider ahead by 3 s: a session stamped exactly at the cutoff is refused',
  'R1 provider ahead by 3 s: a session stamped one second after the cutoff is admitted',
  'R1 provider behind by 3 s: a session stamped exactly at the cutoff is refused',
  'R1 provider behind by 3 s: a session stamped one second after the cutoff is admitted',
  'R1 a session refused inside the tolerance signs in again and is admitted',
  'F2 a failed provider revoke is owed by the fence and the drain retries it once the provider recovers',
  'F2 the drain dead-letters an owed revoke after its bounded attempts and logs no identifier',
  'F2 a replay of the completed recovery retries the owed revoke and ends no session opened after it',
  'F2 the drain retry is bounded by the fence: a session opened after the recovery survives it',
  'F2 a successful provider revoke settles the owed record at once',
  'F2 without the queue migration the fence still commits and the cutoff holds',
  "F2 the drain and a replay end only the recovered identity's provider sessions",
  'P a password change by a bearer caller ends every other session and keeps the caller',
  'P a password change by a BFF caller keeps that BFF session and ends the others',
  'P without a proven caller session every session ends, the caller included',
  'P a later recovery ends the session a password change kept',
  'P an owed revoke from a password change never ends the kept session',
];

describe('FR-016 recovery revocation follow-ups (PGlite)', () => {
  it('runs every case', () => {
    expect(Object.keys(results).sort()).toEqual([...CASES].sort());
  });
  for (const name of CASES) it(`FR-016 ${name}`, proves(name));
});

// In-process half: the product cutoff rule the R1 cases above exercise through
// the runner. It runs at the production tolerance (no second number here), so
// it fails if the boundary moves.
describe('FR-016 cutoff boundary, in-process (product helper)', () => {
  const CUTOFF_MS = Date.UTC(2026, 10, 28, 12, 0, 0);

  it('R1 a session stamped exactly at the cutoff is refused', () => {
    expect(sessionAuthenticatedAtOrBeforeCutoff(CUTOFF_MS, CUTOFF_MS)).toBe(
      true,
    );
  });

  it('R1 a session stamped one second after the cutoff is admitted', () => {
    expect(
      sessionAuthenticatedAtOrBeforeCutoff(CUTOFF_MS + 1000, CUTOFF_MS),
    ).toBe(false);
  });
});
