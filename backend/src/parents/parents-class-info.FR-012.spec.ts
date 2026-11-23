import { ForbiddenException } from '@nestjs/common';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';
import {
  assertSchoolPrincipalAccess,
  assertStudentClassInfoAccess,
} from './parents-access-scope.helper';

/**
 * Feature 21 FR-012 / FR-018 (BP-GUARDIAN-LINK-AC-001,
 * BP-BLUEPRINT-0349-R01-AC-001), R14 sibling-leaf isolation: the class-info
 * and school-principal parent paths read the legacy student_guardians link.
 * Flag identity.relationships ON: the legacy link is necessary but no longer
 * sufficient; the parent principal must also hold a LIVE relationship whose
 * purpose projects learner_summary for that learner, in that learner's own
 * school and tenant. Flag OFF: the legacy decision stands, unchanged, and no
 * relationship row is read.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const PARENT = '33333333-3333-4333-8333-333333333333';
const GUARDIAN = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-55555555555a';
const PAST = new Date(Date.now() - 86_400_000);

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

/** A legacy-linked parent of LEARNER (school A); relationships as given. */
function world(relationships: Rel[]) {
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
    // Deliberately ignores `where`: the helper must re-check tenant, school,
    // party, purpose and liveness itself.
    learner_relationships: { findMany: jest.fn(async () => relationships) },
  };
}

const classInfo = (p: ReturnType<typeof world>) =>
  assertStudentClassInfoAccess(p as never, PARENT, T, LEARNER);
const principal = (p: ReturnType<typeof world>) =>
  assertSchoolPrincipalAccess(p as never, PARENT, T, ORG_A);

describe('FR-012 parent class-info and principal paths read the live relationship', () => {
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

    it('admits a legacy-linked parent holding a live guardian relationship', async () => {
      await expect(classInfo(world([rel()]))).resolves.toBeUndefined();
      await expect(principal(world([rel()]))).resolves.toBeUndefined();
    });

    it.each([
      ['revoked', rel({ state: 'revoked' })],
      ['disputed', rel({ state: 'disputed' })],
      ['expired', rel({ effective_from: new Date(0), effective_to: PAST })],
      ['cross-tenant', rel({ tenant_id: OTHER_T })],
      ['cross-school (sibling leaf)', rel({ organization_id: ORG_B })],
      ['no-purpose: payer only', rel({ purpose: 'payer' })],
      [
        'no-purpose: emergency contact only',
        rel({ purpose: 'emergency_contact' }),
      ],
      ['no-purpose: pickup only', rel({ purpose: 'pickup' })],
    ])(
      'a %s relationship gives the legacy-linked parent nothing',
      async (_l, r) => {
        await expect(classInfo(world([r]))).rejects.toThrow(ForbiddenException);
        await expect(principal(world([r]))).rejects.toThrow(ForbiddenException);
      },
    );

    it('no relationship at all gives the legacy-linked parent nothing', async () => {
      await expect(classInfo(world([]))).rejects.toThrow(ForbiddenException);
      await expect(principal(world([]))).rejects.toThrow(ForbiddenException);
    });

    it('scopes the relationship read to the tenant and the learner school', async () => {
      const p = world([rel()]);
      await classInfo(p);
      const where = p.learner_relationships.findMany.mock
        .calls[0] as unknown as [
        { where: { tenant_id: string; organization_id: { in: string[] } } },
      ];
      expect(where[0].where.tenant_id).toBe(T);
      expect(where[0].where.organization_id).toEqual({ in: [ORG_A] });
    });

    it('a live relationship never replaces a missing legacy link', async () => {
      const p = world([rel()]);
      p.guardians.findFirst.mockResolvedValue(null as never);
      p.student_guardians.findMany.mockResolvedValue([] as never);
      await expect(classInfo(p)).rejects.toThrow(ForbiddenException);
      await expect(principal(p)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('flag OFF (default)', () => {
    beforeEach(() => {
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    });

    it('is unchanged: the legacy link alone admits and no relationship is read', async () => {
      const p = world([rel({ state: 'revoked' })]);
      await expect(classInfo(p)).resolves.toBeUndefined();
      await expect(principal(p)).resolves.toBeUndefined();
      expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
      expect(p.student_guardians.findMany).not.toHaveBeenCalled();
      expect(p.guardians.findFirst).toHaveBeenCalledTimes(2);
    });
  });
});
