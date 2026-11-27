import {
  PURPOSE_PROJECTIONS,
  partyMayProject,
  type RelationshipFacts,
} from '../identity/learner-relationship.rules';
import {
  assertCrossTenantReadAllowed,
  guardExportChunk,
  evaluateSupportElevation,
} from '../principal/support-elevation-policy.helper';
import {
  ATTEMPT,
  COMPLETE_ELEVATION,
  NOW,
} from '../principal/support-elevation-fixture.helper';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertCurrentAssignment,
  currentAssignmentWhere,
} from '../common/capabilities/institution-model-authority.capabilities';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  SIBLING_SCHOOL,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

const LEARNER = '10000000-0000-4000-8000-000000000001';
const SIBLING_LEARNER = '10000000-0000-4000-8000-000000000002';
const PAYER = { party_type: 'guardian' as const, party_id: 'payer-1' };
const AT = new Date('2026-11-10T12:00:00Z');
const payerRelationship = (
  overrides: Partial<RelationshipFacts> = {},
): RelationshipFacts => ({
  learner_id: LEARNER,
  party_type: 'guardian',
  party_id: 'payer-1',
  purpose: 'payer',
  state: 'active',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
  ...overrides,
});

describe('BP-ACADEMIC-ASSIGNMENT-001 FR-002 payer, expiry, support and cross-leaf denials', () => {
  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: a live payer relationship unlocks delegated obligations and nothing a pickup or clinical contact reads', () => {
    const rels = [payerRelationship()];
    expect(
      partyMayProject(rels, PAYER, LEARNER, 'delegated_obligations', AT),
    ).toBe(true);
    for (const denied of [
      'pickup_release',
      'incident_contact_minimum',
      'learner_summary',
      'sponsorship_proof',
    ] as const) {
      expect(partyMayProject(rels, PAYER, LEARNER, denied, AT)).toBe(false);
    }
    expect(PURPOSE_PROJECTIONS.payer).toEqual(['delegated_obligations']);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: a payer relationship for a sibling or an ended payer interval grants nothing', () => {
    expect(
      partyMayProject(
        [payerRelationship({ learner_id: SIBLING_LEARNER })],
        PAYER,
        LEARNER,
        'delegated_obligations',
        AT,
      ),
    ).toBe(false);
    expect(
      partyMayProject(
        [payerRelationship({ effective_to: new Date('2026-11-10T12:00:00Z') })],
        PAYER,
        LEARNER,
        'delegated_obligations',
        AT,
      ),
    ).toBe(false);
    expect(
      partyMayProject(
        [payerRelationship({ state: 'revoked' })],
        PAYER,
        LEARNER,
        'delegated_obligations',
        AT,
      ),
    ).toBe(false);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: an unapproved or self-approved support elevation is denied and the denial is audited without ids', async () => {
    const recordDenial = jest.fn().mockResolvedValue(undefined);
    await expect(
      assertCrossTenantReadAllowed(
        ATTEMPT,
        { ...COMPLETE_ELEVATION, approved_by: null },
        NOW,
        recordDenial,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'SUPPORT.ELEVATION.REQUIRED' }),
    });
    expect(recordDenial).toHaveBeenCalledWith({
      action: 'support.elevation.denied',
      resource_type: 'support_elevation',
      reason: 'ROW_DISABLED',
    });
    expect(
      evaluateSupportElevation(
        ATTEMPT,
        { ...COMPLETE_ELEVATION, approved_by: 'operator-1' },
        NOW,
        true,
      ),
    ).toEqual({
      allowed: false,
      reason: 'NOT_APPROVED',
    });
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: support access is time-bound, and an expired elevation stops an export and alerts its owner', async () => {
    const live = { ...COMPLETE_ELEVATION };
    expect(evaluateSupportElevation(ATTEMPT, live, NOW, true)).toEqual({
      allowed: true,
    });
    const expired = { ...COMPLETE_ELEVATION, expires_at: new Date(NOW) };
    expect(evaluateSupportElevation(ATTEMPT, expired, NOW, true)).toEqual({
      allowed: false,
      reason: 'EXPIRED',
    });
    const alert = jest.fn().mockResolvedValue(undefined);
    await expect(
      guardExportChunk(ATTEMPT, expired, NOW, alert, true),
    ).resolves.toBe(false);
    expect(alert).toHaveBeenCalledWith('EXPIRED');
    await expect(
      guardExportChunk(ATTEMPT, live, NOW, alert, true),
    ).resolves.toBe(true);
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: a leaf assignment that is revoked or past its end is not current for the exact leaf and operation', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const db = { staff_leaf_assignments: { findFirst } } as never;
    const actor = { tenantId: TENANT, userId: ACTOR };
    await expect(
      assertCurrentAssignment(db, actor, SCHOOL, OPS.COMMUNICATION_COMPOSE, AT),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'INSTITUTION_AUTHORITY.ASSIGNMENT.NOT_CURRENT',
      }),
    });
    expect(findFirst.mock.calls[0][0].where).toEqual(
      currentAssignmentWhere(actor, SCHOOL, OPS.COMMUNICATION_COMPOSE, AT),
    );
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      staff_user_id: ACTOR,
      revoked_at: null,
      OR: [{ effective_to: null }, { effective_to: { gt: AT } }],
    });
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: moving an assignment to a sibling leaf school with only source authority is refused and appends nothing', async () => {
    const current = {
      id: 'a1',
      assignment_key: 'key',
      version_no: 1,
      staff_id: 's1',
      cohort_version_id: 'c1',
      subject_code: 'MATH',
      effective_from: new Date('2027-01-06T00:00:00Z'),
      effective_to: null,
      status: 'published',
      published_at: new Date(),
      intent_id: null,
      intent_digest: null,
    };
    const create = jest.fn();
    const updateMany = jest.fn();
    const cohortFind = jest.fn().mockResolvedValue(null); // the sibling school's cohort is not visible from SCHOOL
    const prisma = prismaDouble({
      academic_cohort_versions: { findFirst: cohortFind },
      academic_assignment_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(current),
        create,
        updateMany,
      },
    });
    await expect(
      new AcademicAssignmentVersionService(prisma).supersede(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'key',
        {
          intent_id: INTENT,
          base_version_no: 1,
          cohort_version_id: 'sibling-school-cohort',
          subject_code: 'MATH',
          effective_from: '2027-01-06',
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
    expect(cohortFind.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(cohortFind.mock.calls[0][0].where.organization_id).not.toBe(
      SIBLING_SCHOOL,
    );
    expect(create).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });
});
