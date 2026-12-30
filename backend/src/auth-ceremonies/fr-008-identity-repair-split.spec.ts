import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { decideSplit } from './identity-link-policy.helper';

// FR-008 (BP-IDENTITY-REPAIR-001): evidence-reviewed split of a mistaken merge
// with per-record provenance; settled history never moves silently; disabled.

const SRC = '30000000-0000-4000-8000-000000000081';
const REVIEWER = '30000000-0000-4000-8000-000000000082';
const move = { recordType: 'enrolment', recordId: 'r1', settled: false };

describe('FR-008 identity repair split', () => {
  it('is never admitted in release 1', () => {
    expect(
      isCeremonyRowAdmitted('BP-IDENTITY-REPAIR-001', {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
      }),
    ).toBe(false);
  });

  it('requires evidence and a non-empty plan', () => {
    expect(
      decideSplit({
        sourcePrincipalId: SRC,
        evidenceRefs: [],
        moves: [move],
        reviewerPrincipalId: REVIEWER,
      }),
    ).toMatchObject({ reason: 'EVIDENCE_REQUIRED' });
    expect(
      decideSplit({
        sourcePrincipalId: SRC,
        evidenceRefs: ['ev'],
        moves: [],
        reviewerPrincipalId: REVIEWER,
      }),
    ).toMatchObject({ reason: 'EMPTY_PLAN' });
  });

  it('refuses silently transferring settled history', () => {
    expect(
      decideSplit({
        sourcePrincipalId: SRC,
        evidenceRefs: ['ev'],
        moves: [{ ...move, settled: true }],
        reviewerPrincipalId: REVIEWER,
      }),
    ).toMatchObject({ reason: 'SETTLED_HISTORY' });
  });

  it('refuses a duplicated record move and self-review', () => {
    expect(
      decideSplit({
        sourcePrincipalId: SRC,
        evidenceRefs: ['ev'],
        moves: [move, move],
        reviewerPrincipalId: REVIEWER,
      }),
    ).toMatchObject({ reason: 'DUPLICATE_RECORD' });
    expect(
      decideSplit({
        sourcePrincipalId: SRC,
        evidenceRefs: ['ev'],
        moves: [move],
        reviewerPrincipalId: SRC,
      }),
    ).toMatchObject({ reason: 'SELF_REVIEW' });
  });

  it('accepts an evidenced, explicit plan', () => {
    expect(
      decideSplit({
        sourcePrincipalId: SRC,
        evidenceRefs: ['ev'],
        moves: [
          move,
          {
            ...move,
            recordId: 'r2',
            settled: true,
            settledReassignmentApproved: true,
          },
        ],
        reviewerPrincipalId: REVIEWER,
      }),
    ).toEqual({ ok: true });
  });
});
