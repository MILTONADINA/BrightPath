/**
 * US-49.6 / BP-BLUEPRINT-0732-AC-001 and -0733-AC-001: populated screens and
 * prototypes leave completion unsupported; each enabled journey needs its
 * full recovery matrix; cache possession grants nothing.
 */
import {
  effectAuthorized,
  evaluateCompletionClaim,
} from './alumni-journey-claims.helper';
import { journeyEnablable, RECOVERY_CASES } from './alumni-recovery-matrix';
import { nextSettlementStep, restoreGrants } from './alumni-restriction.helper';

describe('US-49.6 availability and completion follow evidence', () => {
  it('populated screens and a donation prototype: completion unsupported', () => {
    expect(
      evaluateCompletionClaim({
        basis: ['POPULATED_SCREENS', 'DONATION_PROTOTYPE'],
      }).status,
    ).toBe('UNSUPPORTED');
  });

  it('a journey cannot be enabled without all thirteen recovery proofs', () => {
    expect(RECOVERY_CASES).toHaveLength(13);
    expect(journeyEnablable('CONTRIBUTION')).toBe(false);
  });

  it('cache possession supplies no authority; indeterminate money reconciles; restore keeps revocations', () => {
    expect(
      effectAuthorized({
        effect: 'PAYMENT',
        operation: 'pay',
        serverAuthorityCurrent: false,
        holdsCachedProjection: true,
      }),
    ).toBe(false);
    expect(
      nextSettlementStep({
        state: 'INDETERMINATE',
        operation_id: 'o',
        reconciliation_ref: 'r',
      }),
    ).toBe('RECONCILE_ORIGINAL');
    expect(
      restoreGrants([{ grant_id: 'g', revoked_at: null }], new Set(['g'])),
    ).toEqual([]);
  });
});
