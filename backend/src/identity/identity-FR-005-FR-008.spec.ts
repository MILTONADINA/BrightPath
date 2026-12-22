import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import {
  assertRequirementAdmitted,
  GLOBAL_CRITERIA,
  IDENTITY_REQUIREMENT_APPLICABILITY,
  IDENTITY_REQUIREMENT_IDS,
  isRequirementAdmitted,
  OPERATION_DISABLED_MESSAGE,
  SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
  type IdentityRequirementId,
} from './identity-requirement-gate';
import {
  assertAnyRelationshipPurposeAdmitted,
  assertRelationshipPurposeAdmitted,
} from './learner-relationships-access.helper';

/**
 * FR-005 (BP-RELEASE-AC-001) and FR-008 (BP-GLOBAL-AC-013): every feature 21
 * operation is server-denied until a signed profile admits its row, and a
 * PENDING applicability cell blocks activation even when admitted.
 */
describe('FR-005 / FR-008 feature 21 release gate', () => {
  it('admits nothing in this build (no signed profile)', () => {
    expect(SIGNED_PROFILE_ADMITTED_REQUIREMENTS.size).toBe(0);
    for (const id of IDENTITY_REQUIREMENT_IDS) {
      expect(isRequirementAdmitted(id)).toBe(false);
    }
  });

  it('answers the one registered 404 RELEASE.OPERATION.DISABLED', () => {
    expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]).toBe(404);
    const bodies = IDENTITY_REQUIREMENT_IDS.map((id) => {
      try {
        assertRequirementAdmitted(id);
      } catch (error) {
        expect(error).toBeInstanceOf(DomainException);
        return JSON.stringify((error as DomainException).getResponse());
      }
      throw new Error(`${id} was admitted`);
    });
    expect(new Set(bodies).size).toBe(1);
    expect(bodies[0]).toContain('RELEASE.OPERATION.DISABLED');
    expect(bodies[0]).toContain(OPERATION_DISABLED_MESSAGE);
  });

  it('carries exactly one applicability cell per row and criterion', () => {
    expect(Object.keys(IDENTITY_REQUIREMENT_APPLICABILITY).sort()).toEqual(
      [...IDENTITY_REQUIREMENT_IDS].sort(),
    );
    for (const id of IDENTITY_REQUIREMENT_IDS) {
      const cells = IDENTITY_REQUIREMENT_APPLICABILITY[id].cells;
      expect(Object.keys(cells).sort()).toEqual([...GLOBAL_CRITERIA].sort());
    }
  });

  it('a PENDING cell blocks activation even when the profile names the row', () => {
    const admitted = new Set<IdentityRequirementId>(IDENTITY_REQUIREMENT_IDS);
    for (const id of IDENTITY_REQUIREMENT_IDS) {
      const hasPending = Object.values(
        IDENTITY_REQUIREMENT_APPLICABILITY[id].cells,
      ).includes('PENDING');
      expect(isRequirementAdmitted(id, admitted)).toBe(!hasPending);
    }
    // Every row but the owner-settled BP-INVITATION-ISSUE-001 (signed receipt
    // OWNER-CELLS-FIRST-SCHOOL-20261218) has a PENDING cell, so only it activates,
    // and only when the profile names it.
    expect(
      IDENTITY_REQUIREMENT_IDS.filter((id) =>
        isRequirementAdmitted(id, admitted),
      ),
    ).toEqual(['BP-INVITATION-ISSUE-001']);
    expect(isRequirementAdmitted('BP-INVITATION-ISSUE-001')).toBe(false);
  });

  it('matches the spec register cells for the invitation and full-scope rows', () => {
    const issue = IDENTITY_REQUIREMENT_APPLICABILITY['BP-INVITATION-ISSUE-001'];
    expect(issue.cells['005']).toBe('APPLIES');
    expect(issue.cells['006']).toBe('APPLIES');
    const accept =
      IDENTITY_REQUIREMENT_APPLICABILITY['BP-INVITATION-ACCEPT-001'];
    expect(accept.cells['005']).toBe('PENDING');
    const pickup = IDENTITY_REQUIREMENT_APPLICABILITY['BP-PICKUP-LINK-001'];
    expect(pickup.cells['013']).toBe('APPLIES');
    expect(pickup.cells['001']).toBe('PENDING');
    const guardian = IDENTITY_REQUIREMENT_APPLICABILITY['BP-GUARDIAN-LINK-001'];
    expect(guardian.cells['005']).toBe('PENDING');
    expect(guardian.cells['006']).toBe('PENDING');
    expect(guardian.cells['007']).toBe('APPLIES');
  });

  it('relationship routes refuse before any domain read for every purpose', () => {
    expect(() => assertAnyRelationshipPurposeAdmitted()).toThrow(
      DomainException,
    );
    for (const purpose of [
      'guardian',
      'payer',
      'sponsor',
      'pickup',
      'emergency_contact',
      'communication',
      'not-a-purpose',
    ]) {
      expect(() => assertRelationshipPurposeAdmitted(purpose)).toThrow(
        DomainException,
      );
    }
  });

  it('communication is never admitted through this feature', () => {
    const all = new Set<IdentityRequirementId>(IDENTITY_REQUIREMENT_IDS);
    expect(() =>
      assertRelationshipPurposeAdmitted('communication', all),
    ).toThrow(DomainException);
  });
});
