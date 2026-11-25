import { ErrorCode } from '../common/errors/error-codes';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import {
  mayWithdraw,
  representativeRelationshipCurrent,
  verifyClaimedAuthority,
} from './consent-authority.helper';

/**
 * Feature 83 FR-007 with feature 21 FR-012 / FR-018
 * (BP-BLUEPRINT-0349-R01-AC-001: "Revoked custody removes relevant access
 * despite an old enrollment consent box"): the consent representative check
 * read only the legacy student_guardians link. Flag identity.relationships
 * ON: the grantor must ALSO hold a live relationship whose purpose projects
 * learner_summary for the student, in the student's own school and tenant.
 * Flag OFF: the legacy answer, unchanged, with no relationship read.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const GRANTOR = '33333333-3333-4333-8333-333333333333';
const GUARDIAN = '44444444-4444-4444-8444-444444444444';
const STUDENT = '55555555-5555-4555-8555-55555555555a';
const PAST = new Date(Date.now() - 86_400_000);

const actor: PrivacyActor = {
  tenantId: T,
  userId: GRANTOR,
  scope: { tenantWide: false, organizationIds: [ORG_A] },
};

interface Rel {
  id: string;
  tenant_id: string;
  organization_id: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
}

function rel(over: Partial<Rel> = {}): Rel {
  return {
    id: 'rel-1',
    tenant_id: T,
    organization_id: ORG_A,
    learner_id: STUDENT,
    party_type: 'principal',
    party_id: GRANTOR,
    purpose: 'guardian',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

function db(relationships: Rel[], legacyLink = true) {
  return {
    student_guardians: {
      findFirst: jest.fn(async () => (legacyLink ? { id: 'link-1' } : null)),
    },
    students: {
      findFirst: jest.fn(async () => ({ organization_id: ORG_A })),
    },
    guardians: { findMany: jest.fn(async () => [{ id: GUARDIAN }]) },
    organizations: {
      findMany: jest.fn(async () => [{ id: ORG_A }, { id: ORG_B }]),
    },
    // Ignores `where`: the helper must re-check every predicate itself.
    learner_relationships: { findMany: jest.fn(async () => relationships) },
  };
}

const current = (d: ReturnType<typeof db>) =>
  representativeRelationshipCurrent(d as never, T, GRANTOR, STUDENT);

describe('FR-007 / FR-012 consent representative check reads the live relationship', () => {
  const saved = process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
  afterEach(() => {
    if (saved === undefined)
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    else process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = saved;
  });

  describe('flag ON', () => {
    beforeEach(() => {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    });

    it('a legacy link plus a live guardian relationship is current', async () => {
      expect(await current(db([rel()]))).toBe(true);
      expect(
        await current(
          db([rel({ party_type: 'guardian', party_id: GUARDIAN })]),
        ),
      ).toBe(true);
    });

    it.each([
      ['revoked', rel({ state: 'revoked' })],
      ['disputed', rel({ state: 'disputed' })],
      ['superseded', rel({ state: 'superseded' })],
      ['expired', rel({ effective_from: new Date(0), effective_to: PAST })],
      ['cross-tenant', rel({ tenant_id: OTHER_T })],
      ['cross-school (sibling leaf)', rel({ organization_id: ORG_B })],
      ['another learner', rel({ learner_id: 'sibling' })],
      ['no-purpose: payer', rel({ purpose: 'payer' })],
      ['no-purpose: emergency contact', rel({ purpose: 'emergency_contact' })],
      ['no-purpose: communication', rel({ purpose: 'communication' })],
    ])('a %s relationship is not representative authority', async (_l, r) => {
      const d = db([r]);
      expect(await current(d)).toBe(false);
      await expect(
        verifyClaimedAuthority(
          d as never,
          actor,
          'REPRESENTATIVE',
          'STUDENT',
          STUDENT,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.CONSENT_GRANT_REFUSED });
      expect(
        await mayWithdraw(d as never, actor, {
          grantor_ref: 'someone-else',
          subject_kind: 'STUDENT',
          subject_ref: STUDENT,
        }),
      ).toBe(false);
    });

    it('a live relationship never replaces a missing legacy link', async () => {
      expect(await current(db([rel()], false))).toBe(false);
    });

    it('a soft-deleted or foreign student has no current representative', async () => {
      const d = db([rel()]);
      d.students.findFirst.mockResolvedValue(null as never);
      expect(await current(d)).toBe(false);
    });

    it('reads the student and the relationship inside the tenant and school', async () => {
      const d = db([rel()]);
      await current(d);
      expect(d.students.findFirst).toHaveBeenCalledWith({
        where: { id: STUDENT, tenant_id: T, deleted_at: null },
        select: { organization_id: true },
      });
      const [args] = d.learner_relationships.findMany.mock
        .calls[0] as unknown as [
        { where: { tenant_id: string; organization_id: { in: string[] } } },
      ];
      expect(args.where.tenant_id).toBe(T);
      expect(args.where.organization_id).toEqual({ in: [ORG_A] });
    });
  });

  describe('flag OFF (default)', () => {
    beforeEach(() => {
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    });

    it('is unchanged: the legacy link alone decides and no relationship is read', async () => {
      const d = db([rel({ state: 'revoked' })]);
      expect(await current(d)).toBe(true);
      expect(await current(db([], false))).toBe(false);
      expect(d.learner_relationships.findMany).not.toHaveBeenCalled();
      expect(d.students.findFirst).not.toHaveBeenCalled();
      expect(d.student_guardians.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: T,
          student_id: STUDENT,
          guardians: { tenant_id: T, user_id: GRANTOR },
          students: { tenant_id: T, deleted_at: null },
        },
        select: { id: true },
      });
    });
  });
});
