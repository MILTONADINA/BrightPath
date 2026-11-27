import {
  decideLink,
  decideSplit,
  decideUnlink,
} from './identity-link-policy.helper';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';

// US-05.6 independent test: equal emails under two provider subjects, unlink
// the last factor, split a mistaken merge: no implicit merge, no stranded
// account, provenance recorded; all three stay disabled in release 1.

const A = '30000000-0000-4000-8000-0000000006a1';
const B = '30000000-0000-4000-8000-0000000006b1';

describe('US-05.6 link, unlink and repair without merging people', () => {
  it('runs the sequence', () => {
    // Two provider subjects with an identical verified email: the second is a collision.
    expect(
      decideLink({
        principalId: B,
        subjectHeldBy: A,
        freshProofVerified: true,
      }),
    ).toMatchObject({ reason: 'COLLISION' });
    const only = { id: 'l1', principalId: A };
    expect(
      decideUnlink({
        actorPrincipalId: A,
        target: only,
        actorActiveLinks: [only],
      }),
    ).toMatchObject({ reason: 'LAST_FACTOR' });
    expect(
      decideSplit({
        sourcePrincipalId: A,
        reviewerPrincipalId: B,
        evidenceRefs: ['case-1'],
        moves: [{ recordType: 'enrolment', recordId: 'e1', settled: false }],
      }),
    ).toEqual({ ok: true });
    for (const row of [
      'BP-IDENTITY-LINK-001',
      'BP-IDENTITY-UNLINK-001',
      'BP-IDENTITY-REPAIR-001',
    ]) {
      expect(
        isCeremonyRowAdmitted(row, {
          BFF_WEB_SESSION_ENABLED: 'true',
          BFF_CEREMONIES_ENABLED: 'true',
        }),
      ).toBe(false);
    }
  });
});
