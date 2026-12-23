/**
 * VERIFIER (J004, AC1/AC2): direct SQL as service_role on the real migration
 * chain (PPS-7). Failed on 31520e0df6, where only the CHECK existed.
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

// PPS-7 siblings of the four attempts above.
it.each([
  'rewriteDrafterOnly',
  'eraseDrafterOnly',
  'recordDrafterAfterwards',
  'replaceUnrecordedSignature',
  'replaceUnrecordedSigner',
  'redateUnrecordedSignature',
  'eraseDrafterOfSignedRow',
  'rewriteDrafterOfSignedRow',
  'recordDrafterOnLegacySigned',
])('the database refuses %s', (attempt) => {
  expect(results[attempt]).toBe('refused');
});

it.each([['supersedeLegacySigned'], ['insertSignedBySecondPerson']])(
  'control: the database accepts %s',
  (attempt) => {
    expect(results[attempt]).toBe('accepted');
  },
);

// Each refusal comes from the guard that owns it, not from some other failure.
it.each([
  ['drafterSigns', 'academic_publication_policies_two_person'],
  ['signUnrecordedDraft', 'drafter_unrecorded'],
  ['insertSignedUnrecorded', 'drafter_unrecorded'],
  ['replaceUnrecordedSignature', 'drafter_unrecorded'],
  ['replaceUnrecordedSigner', 'drafter_unrecorded'],
  ['redateUnrecordedSignature', 'drafter_unrecorded'],
  ['eraseDrafterAndSign', 'drafter_immutable'],
  ['rewriteDrafterAndSign', 'drafter_immutable'],
  ['rewriteDrafterOnly', 'drafter_immutable'],
  ['eraseDrafterOnly', 'drafter_immutable'],
  ['recordDrafterAfterwards', 'drafter_immutable'],
  ['eraseDrafterOfSignedRow', 'drafter_immutable'],
  ['rewriteDrafterOfSignedRow', 'drafter_immutable'],
  ['recordDrafterOnLegacySigned', 'drafter_immutable'],
])('%s is refused by %s', (attempt, guard) => {
  expect(results[`reason.${attempt}`]).toContain(guard);
});
