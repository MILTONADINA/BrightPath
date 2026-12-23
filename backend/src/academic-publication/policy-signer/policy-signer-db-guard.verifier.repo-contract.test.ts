/**
 * PPS-7 (J004, AC1/AC2): direct SQL as service_role on the real migration
 * chain. Written by the independent verifier; on 31520e0df6 the CHECK alone
 * compared only the two stored values.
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
  'assignDrafterLater',
  'eraseDrafterOnly',
  'eraseDrafterOfSigned',
  'rewriteDrafterOfSigned',
  'reassignLegacySignature',
])('the database refuses %s', (attempt) => {
  expect(results[attempt]).toBe('refused');
});

it('control: a signed row with no recorded drafter can still be superseded', () => {
  expect(results.supersedeLegacySigned).toBe('accepted');
});
