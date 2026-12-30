/**
 * FR-015 (BP-BLUEPRINT-0733-001): wrong scope or revoked access is denied
 * without person-presence leakage; restrictions propagate to lookup, count,
 * export, cache and queued communication; a conflict keeps one operation with
 * an explicit indeterminate state; restore never resurrects revoked grants.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  denyWithoutPresence,
  nextSettlementStep,
  propagationComplete,
  RESTRICTION_SURFACES,
  restoreGrants,
  restrictionPropagation,
  unsyncedBytesRecoverable,
} from './alumni-restriction.helper';
import { alumniEventCapacityConflict } from '../alumni/alumni-registration.helper';

describe('FR-015 denial, propagation, indeterminate money and restore', () => {
  it('wrong scope and nonexistence answer the same response', () => {
    const answer = (reason: string) => {
      try {
        denyWithoutPresence(reason);
      } catch (e) {
        return JSON.stringify(
          (e as { getResponse: () => unknown }).getResponse(),
        );
      }
      return '';
    };
    expect(answer('wrong_scope')).toBe(answer('not_found'));
    expect(answer('revoked')).toContain(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it.each([['IDENTITY'], ['DISCLOSURE'], ['INFERENCE']] as const)(
    '%s restriction reaches every surface',
    (kind) => {
      const p = restrictionPropagation('digest', kind);
      expect(p.surfaces).toEqual([...RESTRICTION_SURFACES]);
      expect(propagationComplete(p)).toBe(true);
      expect(p.reverify_identity).toBe(kind === 'IDENTITY');
    },
  );

  it('an INDETERMINATE operation is reconciled, never charged again', () => {
    expect(nextSettlementStep(null)).toBe('CREATE');
    expect(
      nextSettlementStep({
        state: 'INDETERMINATE',
        operation_id: 'op',
        reconciliation_ref: 'r',
      }),
    ).toBe('RECONCILE_ORIGINAL');
    expect(
      nextSettlementStep({ state: 'CONFLICT', retained_operation_id: 'op' }),
    ).toBe('RETURN_EXISTING');
  });

  it('an event capacity race answers an explicit CONFLICT, not a BadRequest', () => {
    const e = alumniEventCapacityConflict();
    expect(e.code).toBe(ErrorCode.ALUMNI_EVENT_CAPACITY_CONFLICT);
    expect(e.getStatus()).toBe(409);
    expect(e.details).toMatchObject({
      state: 'CONFLICT',
      attendance_recorded: false,
    });
  });

  it('restore drops revoked grants and claims no unsynced bytes', () => {
    const restored = restoreGrants(
      [
        { grant_id: 'g1', revoked_at: null },
        { grant_id: 'g2', revoked_at: null },
        { grant_id: 'g3', revoked_at: new Date() },
      ],
      new Set(['g2']),
    );
    expect(restored.map((g) => g.grant_id)).toEqual(['g1']);
    expect(unsyncedBytesRecoverable()).toBe(false);
  });
});
