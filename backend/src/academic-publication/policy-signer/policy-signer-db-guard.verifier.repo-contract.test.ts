/**
 * VERIFIER (J004, AC1/AC2): direct SQL as service_role on the real migration
 * chain. Fails on 31520e0df6: the CHECK compares only the two stored values.
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

jest.setTimeout(240_000);

let results: Record<string, string>;

beforeAll(() => {
  const out = execFileSync(
    process.execPath,
    [join(__dirname, 'policy-signer-db-guard.verifier.mjs')],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  );
  results = JSON.parse(out.trim().split('\n').pop()!);
}, 240_000);

it('control: a second person signs and the recorded drafter is refused', () => {
  expect(results.secondPersonSigns).toBe('accepted');
  expect(results.drafterSigns).toBe('refused');
});

it.each([
  'signUnrecordedDraft',
  'insertSignedUnrecorded',
  'eraseDrafterAndSign',
  'rewriteDrafterAndSign',
])('the database refuses %s', (attempt) => {
  expect(results[attempt]).toBe('refused');
});
