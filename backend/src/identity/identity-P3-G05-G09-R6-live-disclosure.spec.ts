import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ParentChildGuard,
  validateParentChildAccess,
} from '../common/guards/parent-child.guard';
import type { PrismaService } from '../prisma/prisma.service';
import { assertStudentClassInfoAccess } from '../parents/parents-access-scope.helper';
import {
  mayWithdraw,
  representativeRelationshipCurrent,
  verifyClaimedAuthority,
} from '../consents/consent-authority.helper';
import type { PrivacyActor } from '../privacy-rights/privacy-rights-scope.helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from './learner-relationship-live-set.helper';

/**
 * P3 guardian/student/payer matrix build step 2: the legacy-only guardian
 * disclosure paths decide from the LIVE relationship.
 *
 * Rows under proof:
 * - G-05 (feature-21 FR-012 propagation to every disclosure path)
 * - G-09 (feature-83 FR-007 consent representative authority)
 * - R6 (BP-BLUEPRINT-0349-R01-AC-001: revoked custody removes relevant access
 *   despite an old enrolment consent box / guardian link)
 *
 * With `identity.relationships` ON a revoked, disputed or narrowed-out live
 * relationship denies even while a legacy `student_guardians` link survives, a
 * live relationship never needs the legacy link on the guard boundary, and a
 * relationship in another tenant, in a sibling leaf school or for a sibling
 * learner never counts. With the flag OFF every path keeps the legacy answer.
 *
 * Flag ON also needs a real learner school: the live read is narrowed to the
 * learner's own `organization_id`, so a leftover relationship filed under a
 * sibling leaf cannot stand in for the learner's current school.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const PARENT = '33333333-3333-4333-8333-333333333333';
const GUARDIAN = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-55555555555a';
const SIBLING = '55555555-5555-4555-8555-55555555555b';
const PAST = new Date(Date.now() - 86_400_000);
const LONG_AGO = new Date(Date.now() - 10 * 86_400_000);

const actor: PrivacyActor = {
  tenantId: T,
  userId: PARENT,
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
    learner_id: LEARNER,
    party_type: 'guardian',
    party_id: GUARDIAN,
    purpose: 'guardian',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

type Args = { where?: Record<string, unknown> };

/** G-05: the parent class-info path with a surviving legacy link. */
function classWorld(relationships: Rel[]) {
  return {
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'parent', organization_id: null },
      ]),
    },
    students: {
      findFirst: jest.fn(async () => ({ organization_id: ORG_A })),
    },
    guardians: {
      findFirst: jest.fn(async () => ({ id: GUARDIAN })),
      findMany: jest.fn(async () => [{ id: GUARDIAN }]),
    },
    student_guardians: {
      findMany: jest.fn(async () => [{ student_id: LEARNER }]),
    },
    organizations: {
      findMany: jest.fn(async () => [{ id: ORG_A }, { id: ORG_B }]),
    },
    staff: { findFirst: jest.fn(async () => null) },
    student_enrollments: { findFirst: jest.fn(async () => null) },
    timetable_entries: { findFirst: jest.fn(async () => null) },
    // Ignores `where`: every predicate must be re-checked by the helper.
    learner_relationships: { findMany: jest.fn(async () => relationships) },
  };
}

/** G-09: the consent representative check with a surviving legacy link. */
function consentDb(relationships: Rel[]) {
  return {
    student_guardians: { findFirst: jest.fn(async () => ({ id: 'link-1' })) },
    students: {
      findFirst: jest.fn(async () => ({ organization_id: ORG_A })),
    },
    guardians: { findMany: jest.fn(async () => [{ id: GUARDIAN }]) },
    organizations: {
      findMany: jest.fn(async () => [{ id: ORG_A }, { id: ORG_B }]),
    },
    learner_relationships: { findMany: jest.fn(async () => relationships) },
  };
}

/** G-05 / R6: the guard boundary, with or without a legacy link. */
function guardWorld(relationships: Rel[], legacyLink = true) {
  return {
    students: {
      findFirst: jest.fn(async (args: Args = {}) => {
        const where = args.where ?? {};
        if (where.tenant_id !== T) return null;
        // The self lookup filters on profile_id; a parent owns no students row.
        if (where.profile_id !== undefined) return null;
        if (where.id !== LEARNER) return null;
        return { organization_id: ORG_A };
      }),
    },
    guardians: {
      findFirst: jest.fn(async () => (legacyLink ? { id: GUARDIAN } : null)),
      findMany: jest.fn(async (args: Args = {}) =>
        args.where?.tenant_id === T && args.where?.user_id === PARENT
          ? [{ id: GUARDIAN }]
          : [],
      ),
    },
    organizations: {
      findMany: jest.fn(async (args: Args = {}) =>
        args.where?.tenant_id === T ? [{ id: ORG_A }, { id: ORG_B }] : [],
      ),
    },
    learner_relationships: { findMany: jest.fn(async () => relationships) },
  };
}

type GuardWorld = ReturnType<typeof guardWorld>;

function guardContext(studentId = LEARNER): ExecutionContext {
  const request = {
    user: { sub: PARENT, tenant_id: T },
    userRoles: ['parent'],
    params: { studentId },
    query: {},
    body: {},
  };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

const guardFor = (p: GuardWorld) =>
  new ParentChildGuard(p as unknown as PrismaService);

const admits = (p: GuardWorld, studentId = LEARNER) =>
  guardFor(p)
    .canActivate(guardContext(studentId))
    .then(
      () => true,
      () => false,
    );

/** Relationship states that must never disclose (R6, FR-018, FR-012). */
const NON_DISCLOSING: [string, Partial<Rel>][] = [
  ['revoked', { state: 'revoked' }],
  ['disputed', { state: 'disputed' }],
  ['superseded', { state: 'superseded' }],
  ['narrowed out', { state: 'narrowed', effective_to: PAST }],
  ['expired', { effective_from: LONG_AGO, effective_to: PAST }],
  ['cross-tenant', { tenant_id: OTHER_T }],
  ['sibling leaf school', { organization_id: ORG_B }],
  ['sibling learner', { learner_id: SIBLING }],
];

describe('P3 step 2: guardian disclosure paths decide from the live relationship', () => {
  const saved = process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
  afterEach(() => {
    if (saved === undefined)
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    else process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = saved;
  });

  describe('G-05 class info (parents-access-scope.helper)', () => {
    beforeEach(() => {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    });

    it('G-05 a live guardian relationship plus the legacy link admits class info', async () => {
      await expect(
        assertStudentClassInfoAccess(
          classWorld([rel()]) as never,
          PARENT,
          T,
          LEARNER,
        ),
      ).resolves.toBeUndefined();
    });

    it.each(NON_DISCLOSING)(
      'G-05 a %s live relationship denies class info despite a surviving legacy link',
      async (_label, over) => {
        await expect(
          assertStudentClassInfoAccess(
            classWorld([rel(over)]) as never,
            PARENT,
            T,
            LEARNER,
          ),
        ).rejects.toThrow(ForbiddenException);
      },
    );

    it('G-05 a legacy link alone (no relationship at all) denies class info', async () => {
      await expect(
        assertStudentClassInfoAccess(
          classWorld([]) as never,
          PARENT,
          T,
          LEARNER,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('G-05 scopes the live read to the tenant and the learner school', async () => {
      const p = classWorld([rel()]);
      await assertStudentClassInfoAccess(p as never, PARENT, T, LEARNER);
      const [args] = p.learner_relationships.findMany.mock
        .calls[0] as unknown as [Args];
      expect(args.where?.tenant_id).toBe(T);
      expect(args.where?.organization_id).toEqual({ in: [ORG_A] });
    });
  });

  describe('G-09 consent representative authority (consent-authority.helper)', () => {
    beforeEach(() => {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    });

    const current = (p: ReturnType<typeof consentDb>) =>
      representativeRelationshipCurrent(p as never, T, PARENT, LEARNER);

    it('G-09 a live guardian relationship plus the legacy link is representative authority', async () => {
      expect(await current(consentDb([rel()]))).toBe(true);
      expect(
        await current(
          consentDb([rel({ party_type: 'principal', party_id: PARENT })]),
        ),
      ).toBe(true);
    });

    it.each(NON_DISCLOSING)(
      'G-09 a %s live relationship withdraws consent authority despite a surviving legacy link',
      async (_label, over) => {
        const p = consentDb([rel(over)]);
        expect(await current(p)).toBe(false);
        await expect(
          verifyClaimedAuthority(
            p as never,
            actor,
            'REPRESENTATIVE',
            'STUDENT',
            LEARNER,
          ),
        ).rejects.toMatchObject({ code: ErrorCode.CONSENT_GRANT_REFUSED });
        expect(
          await mayWithdraw(p as never, actor, {
            grantor_ref: 'someone-else',
            subject_kind: 'STUDENT',
            subject_ref: LEARNER,
          }),
        ).toBe(false);
      },
    );

    it('G-09 a legacy link alone (no relationship at all) is not representative authority', async () => {
      expect(await current(consentDb([]))).toBe(false);
    });

    it('G-09 scopes the live read to the tenant and the learner school', async () => {
      const p = consentDb([rel()]);
      await current(p);
      const [args] = p.learner_relationships.findMany.mock
        .calls[0] as unknown as [Args];
      expect(args.where?.tenant_id).toBe(T);
      expect(args.where?.organization_id).toEqual({ in: [ORG_A] });
    });
  });

  describe('R6 revoked custody removes access despite an old link (ParentChildGuard)', () => {
    beforeEach(() => {
      process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    });

    it('R6 a revoked live relationship denies the learner although the legacy link survives', async () => {
      expect(await admits(guardWorld([rel({ state: 'revoked' })]))).toBe(false);
    });

    it('R6 a live guardian relationship admits the learner without any legacy link', async () => {
      expect(await admits(guardWorld([rel()], false))).toBe(true);
    });

    it.each(NON_DISCLOSING)(
      'R6 a %s live relationship denies the learner although the legacy link survives',
      async (_label, over) => {
        expect(await admits(guardWorld([rel(over)]))).toBe(false);
      },
    );

    it('R6 a legacy link alone (no relationship at all) never admits', async () => {
      expect(await admits(guardWorld([]))).toBe(false);
    });

    it('R6 a missing learner row fails closed instead of widening to the tenant', async () => {
      const p = guardWorld([rel()], false);
      p.students.findFirst.mockResolvedValue(null as never);
      expect(await admits(p)).toBe(false);
    });

    it('R6 narrows the live read to the learner own school inside the tenant', async () => {
      const p = guardWorld([rel()]);
      expect(await admits(p)).toBe(true);
      const [args] = p.learner_relationships.findMany.mock
        .calls[0] as unknown as [Args];
      expect(args.where?.tenant_id).toBe(T);
      expect(args.where?.organization_id).toEqual({ in: [ORG_A] });
    });

    it('G-05 the standalone validateParentChildAccess decides the same way', async () => {
      await expect(
        validateParentChildAccess(
          guardWorld([rel()], false) as never,
          PARENT,
          LEARNER,
          ['parent'],
          T,
        ),
      ).resolves.toBeUndefined();
      await expect(
        validateParentChildAccess(
          guardWorld([rel({ state: 'revoked' })]) as never,
          PARENT,
          LEARNER,
          ['parent'],
          T,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('flag OFF (default): the legacy decision stands', () => {
    beforeEach(() => {
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    });

    it('R6 a legacy link admits while the relationship is revoked, and no relationship is read', async () => {
      const p = guardWorld([rel({ state: 'revoked' })]);
      expect(await admits(p)).toBe(true);
      expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
    });

    it('R6 no legacy link denies even with a live relationship, and no relationship is read', async () => {
      const p = guardWorld([rel()], false);
      expect(await admits(p)).toBe(false);
      expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
    });
  });
});
