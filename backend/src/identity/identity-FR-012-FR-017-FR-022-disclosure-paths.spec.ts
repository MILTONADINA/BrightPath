import { Prisma } from '@prisma/client';
import { APP_ROLES } from '../auth/app-roles';
import { assertReportCardStudentAccess } from '../academic/report-cards/report-card-class-authz.helper';
import { AttendanceMarkService } from '../attendance/attendance-mark.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';
import { authorizeStudentTarget } from '../common/student-target-access.helper';
import { authorizedCommunicationRecipientKeys } from '../communication/communication-recipient-authorization.helper';
import { RecipientType } from '../communication/dto/communications.dto';
import { FilesService } from '../files/files.service';
import {
  assertStudentGradeAccess,
  gradeReadScopeWhere,
} from '../grades/grades-read-authorization.helper';
import { resolveMaterialAudienceForCaller } from '../lms/lms-material-access.helper';
import { assertReportCardRecipient } from '../notifications/report-card-email-authz.helper';
import { narrowGuardianDerivedPaymentStudentIds } from '../parents/parents-live-learners.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { livePickupRelationship } from '../transport/transport-assignment-decision.helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from './learner-relationship-live-set.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  liveRelationshipExistsSql,
  narrowLearnersForPath,
} from './learner-relationship-path-narrowing.helper';

/**
 * FR-012 / FR-017 / FR-018 / FR-022, US-21.8 / US-21.10: a relationship
 * change reaches EVERY guardian-derived disclosure path.
 *
 * Flag identity.relationships ON: revoking one purpose for one learner denies
 * only that learner on each path (the sibling in another school stays); an
 * emergency contact is denied grades, attendance, messages, documents and
 * reports (it projects only incident_contact_minimum); payer and sponsor
 * parties get nothing on these paths; pickup needs its own live pickup
 * relationship and revoking it leaves payer reads unchanged. Flag OFF: every
 * path behaves exactly as the legacy student_guardians link decides.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const PARENT_USER = '33333333-3333-4333-8333-333333333333';
const GUARDIAN = '44444444-4444-4444-8444-444444444444';
const A = '55555555-5555-4555-8555-55555555555a';
const B = '55555555-5555-4555-8555-55555555555b';
const NOW = new Date();
const PAST = new Date(NOW.getTime() - 86_400_000);
const LONG_AGO = new Date(NOW.getTime() - 10 * 86_400_000);
const orgOf = (id: string) => (id === A ? ORG_A : ORG_B);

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

function rel(learner: string, purpose: string, over: Partial<Rel> = {}): Rel {
  return {
    id: `${learner}:${purpose}`,
    tenant_id: T,
    organization_id: orgOf(learner),
    learner_id: learner,
    party_type: 'guardian',
    party_id: GUARDIAN,
    purpose,
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

type Args = { where?: any };

function inList(filter: unknown, value: string): boolean {
  if (filter === undefined) return true;
  if (typeof filter === 'string') return filter === value;
  const list = (filter as { in?: string[] })?.in;
  return Array.isArray(list) ? list.includes(value) : true;
}

function world(relationships: Rel[]) {
  const legacy = [A, B];
  const linkRow = (id: string) => ({
    student_id: id,
    guardian_id: GUARDIAN,
    guardians: {
      id: GUARDIAN,
      user_id: PARENT_USER,
      email_opt_in: true,
    },
    students: { first_name: id, last_name: '' },
  });
  const prisma = {
    students: {
      // The parent is never the learner itself: a self lookup keyed by
      // profile_id finds nothing.
      findFirst: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T &&
        legacy.includes(where?.id) &&
        where?.profile_id === undefined
          ? { id: where.id, profile_id: null, organization_id: orgOf(where.id) }
          : null,
      ),
      findMany: jest.fn(async () => []),
    },
    guardians: {
      findFirst: jest.fn(async ({ where }: Args = {}) => {
        const sid = where?.student_guardians?.some?.student_id;
        return where?.tenant_id === T &&
          where?.user_id === PARENT_USER &&
          legacy.includes(sid)
          ? { id: GUARDIAN }
          : null;
      }),
      findMany: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T && inList(where?.user_id, PARENT_USER)
          ? [{ id: GUARDIAN, user_id: PARENT_USER }]
          : [],
      ),
    },
    student_guardians: {
      findMany: jest.fn(async ({ where }: Args = {}) => {
        if (where?.tenant_id !== T) return [];
        const orgFilter = where?.students?.organization_id?.in as
          string[] | undefined;
        return legacy
          .filter((id) => inList(where?.student_id, id))
          .filter((id) => !orgFilter || orgFilter.includes(orgOf(id)))
          .map(linkRow);
      }),
      findFirst: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T && legacy.includes(where?.student_id)
          ? linkRow(where.student_id)
          : null,
      ),
    },
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'parent', organization_id: null },
      ]),
    },
    organizations: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T ? [{ id: ORG_A }, { id: ORG_B }] : [],
      ),
    },
    profiles: {
      findMany: jest.fn(async () => [{ id: PARENT_USER }]),
    },
    staff: { findMany: jest.fn(async () => []) },
    student_enrollments: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        legacy
          .filter((id) => inList(where?.student_id, id))
          .map((id) => ({ class_sections: { class_id: `class-${id}` } })),
      ),
    },
    student_course_enrollments: { findMany: jest.fn(async () => []) },
    // Deliberately ignores `where`: the helper must re-check tenant, school,
    // party, learner, purpose and liveness itself.
    learner_relationships: {
      findMany: jest.fn(async () => relationships),
    },
  };
  return prisma as unknown as typeof prisma & PrismaService;
}

type World = ReturnType<typeof world>;

const allow = async (fn: () => Promise<unknown>) =>
  fn().then(
    () => true,
    () => false,
  );

/** Every guardian-derived disclosure path, as "does learner X disclose?". */
const PATHS: Record<string, (p: World, learner: string) => Promise<boolean>> = {
  grades: (p, l) =>
    allow(() =>
      assertStudentGradeAccess(p, T, l, {
        userId: PARENT_USER,
        roles: ['parent'],
      }),
    ),
  gradesList: async (p, l) => {
    const where = await gradeReadScopeWhere(p, T, {
      userId: PARENT_USER,
      roles: ['parent'],
    });
    const ors = (where.OR ?? []) as Array<{ student_id?: { in: string[] } }>;
    return ors.some((o) => o.student_id?.in.includes(l) ?? false);
  },
  attendance: async (p, l) => {
    const notifyAbsence = jest.fn(async () => undefined);
    const service = new AttendanceMarkService(
      p,
      { notifyAbsence } as never,
      {} as never,
    );
    await (
      service as unknown as {
        notifyGuardiansOfAbsence: (
          ids: string[],
          t: string,
          d: Date,
          o: string,
        ) => Promise<void>;
      }
    ).notifyGuardiansOfAbsence([l], T, NOW, orgOf(l));
    return notifyAbsence.mock.calls.length > 0;
  },
  messages: async (p, l) => {
    // The directory SQL carries the fragment; evaluate it against the world.
    const sql = liveRelationshipExistsSql(
      T,
      Prisma.sql`child.id`,
      Prisma.sql`child.organization_id`,
      Prisma.sql`${PARENT_USER}::uuid`,
      GUARDIAN_PATH_PROJECTION,
    );
    if (sql === Prisma.empty) return true;
    const kept = await narrowLearnersForPath(
      p,
      T,
      [orgOf(l)],
      PARENT_USER,
      [l],
      GUARDIAN_PATH_PROJECTION,
    );
    return kept.includes(l);
  },
  communication: async (p, l) => {
    const keys = await authorizedCommunicationRecipientKeys(
      p,
      T,
      [{ recipient_id: PARENT_USER, recipient_type: RecipientType.PARENT }],
      { tenantWide: false, organizationIds: [orgOf(l)] },
    );
    return keys.size > 0;
  },
  documents: (p, l) => {
    const files = new FilesService({} as never, p, {} as never, {} as never);
    return (
      files as unknown as {
        callerOwnsEntity: (
          t: string,
          id: string,
          tenant: string,
          c: { userId: string; roles: string[] },
        ) => Promise<boolean>;
      }
    ).callerOwnsEntity('student', l, T, {
      userId: PARENT_USER,
      roles: ['parent'],
    });
  },
  parentChild: (p, l) =>
    allow(() => validateParentChildAccess(p, PARENT_USER, l, ['parent'], T)),
  studentTarget: (p, l) =>
    allow(() =>
      authorizeStudentTarget(p, {
        tenantId: T,
        actorUserId: PARENT_USER,
        studentId: l,
        authorizedRoleRows: [{ role: 'parent', organization_id: null }],
        staffCapabilities: ['admin'],
      }),
    ),
  // F-1 containment closes the report card to a parent-only session (no
  // learner or guardian sees grades in the first profile, feature 01 FR-014),
  // so the relationship gate is probed through the path that stays open: a
  // staff member who is also this learner's guardian.
  reportCard: (p, l) =>
    allow(() =>
      assertReportCardStudentAccess(p, T, l, 'term-1', PARENT_USER, [
        APP_ROLES.PARENT,
        APP_ROLES.TEACHER,
      ]),
    ),
  reportCardEmail: (p, l) =>
    allow(() =>
      assertReportCardRecipient(
        p,
        T,
        { id: l, guardian_email: null },
        'guardian@example.test',
      ),
    ),
  lms: async (p, l) => {
    const audience = await resolveMaterialAudienceForCaller(p, PARENT_USER, T, [
      APP_ROLES.PARENT,
    ]);
    return audience?.classIds.includes(`class-${l}`) ?? false;
  },
};

const PATH_NAMES = Object.keys(PATHS);

async function verdicts(p: World, learner: string) {
  const out: Record<string, boolean> = {};
  for (const name of PATH_NAMES) out[name] = await PATHS[name](p, learner);
  return out;
}

/**
 * F66 FR-003: guardian access to LMS objects derives only from a current
 * relationship AND an exact publication grant, and no guardian actor is
 * enabled in release 1 - so the LMS material audience never discloses a
 * learner to a guardian, whatever the relationship state (a guardian is never
 * a learner on that path).
 */
const GUARDIAN_LMS_ENABLED_IN_RELEASE = false;

const every = (v: boolean) =>
  Object.fromEntries(
    PATH_NAMES.map((n) => [
      n,
      n === 'lms' ? v && GUARDIAN_LMS_ENABLED_IN_RELEASE : v,
    ]),
  );

describe('FR-012 FR-017 FR-018 FR-022 US-21.8 US-21.10 disclosure paths', () => {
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

    it('live guardian relationships disclose both siblings on every path', async () => {
      const p = world([rel(A, 'guardian'), rel(B, 'guardian')]);
      expect(await verdicts(p, A)).toEqual(every(true));
      expect(await verdicts(p, B)).toEqual(every(true));
    });

    it.each(['revoked', 'disputed', 'superseded'])(
      'a %s guardian relationship for one learner denies only that learner on each path',
      async (state) => {
        const p = world([rel(A, 'guardian', { state }), rel(B, 'guardian')]);
        const a = await verdicts(p, A);
        // The parent-level recipient check stays true through sibling B.
        expect({ ...a, communication: false }).toEqual(every(false));
        expect(await verdicts(p, B)).toEqual(every(true));
      },
    );

    it('an expired guardian interval denies that learner; the sibling stays', async () => {
      const p = world([
        rel(A, 'guardian', { effective_from: LONG_AGO, effective_to: PAST }),
        rel(B, 'guardian'),
      ]);
      const a = await verdicts(p, A);
      expect({ ...a, communication: false }).toEqual(every(false));
      expect(await verdicts(p, B)).toEqual(every(true));
    });

    it('FR-017: an emergency contact is denied grades, attendance, messages, documents and reports', async () => {
      const p = world([
        rel(A, 'emergency_contact'),
        rel(B, 'emergency_contact'),
      ]);
      expect(await verdicts(p, A)).toEqual(every(false));
      expect(await verdicts(p, B)).toEqual(every(false));
    });

    it.each(['payer', 'sponsor', 'pickup'])(
      'a %s relationship alone gets nothing on guardian disclosure paths',
      async (purpose) => {
        const p = world([rel(A, purpose), rel(B, purpose)]);
        expect(await verdicts(p, A)).toEqual(every(false));
      },
    );

    it('a relationship in another tenant or the wrong school never counts', async () => {
      const p = world([
        rel(A, 'guardian', {
          tenant_id: '00000000-0000-4000-8000-0000000000ff',
        }),
        rel(B, 'guardian', { organization_id: ORG_A }),
      ]);
      expect((await verdicts(p, A)).grades).toBe(false);
      expect((await verdicts(p, B)).grades).toBe(false);
    });

    describe('FR-022 pickup', () => {
      const ctx = { tenantId: T, userId: PARENT_USER };

      it('a live pickup relationship authorizes pickup', async () => {
        const p = world([rel(A, 'pickup')]);
        expect(await livePickupRelationship(p, ctx, ORG_A, A, NOW)).toBe(true);
      });

      it('a guardian or payer relationship alone never authorizes pickup', async () => {
        const p = world([rel(A, 'guardian'), rel(A, 'payer')]);
        expect(await livePickupRelationship(p, ctx, ORG_A, A, NOW)).toBe(false);
      });

      it.each([
        ['disputed', { state: 'disputed' }],
        ['revoked', { state: 'revoked' }],
        ['expired', { effective_from: LONG_AGO, effective_to: PAST }],
      ])('a %s pickup relationship denies', async (_label, over) => {
        const p = world([rel(A, 'pickup', over)]);
        expect(await livePickupRelationship(p, ctx, ORG_A, A, NOW)).toBe(false);
      });

      it('a pickup relationship for the sibling never authorizes the wrong learner', async () => {
        const p = world([rel(B, 'pickup')]);
        expect(await livePickupRelationship(p, ctx, ORG_A, A, NOW)).toBe(false);
      });

      it('revoking pickup leaves payer reads and guardian paths unchanged', async () => {
        const before = world([
          rel(A, 'guardian'),
          rel(A, 'payer'),
          rel(A, 'pickup'),
        ]);
        const after = world([
          rel(A, 'guardian'),
          rel(A, 'payer'),
          rel(A, 'pickup', { state: 'revoked' }),
        ]);
        expect(await livePickupRelationship(before, ctx, ORG_A, A, NOW)).toBe(
          true,
        );
        expect(await livePickupRelationship(after, ctx, ORG_A, A, NOW)).toBe(
          false,
        );
        for (const p of [before, after]) {
          expect(
            await narrowGuardianDerivedPaymentStudentIds(p, T, PARENT_USER, [
              A,
            ]),
          ).toEqual([A]);
        }
        expect((await verdicts(after, A)).grades).toBe(true);
      });
    });

    it('messages SQL fragment admits only purposes that project learner_summary', () => {
      const sql = liveRelationshipExistsSql(
        T,
        Prisma.sql`student.id`,
        Prisma.sql`student.organization_id`,
        Prisma.sql`guardian.user_id`,
        GUARDIAN_PATH_PROJECTION,
      );
      expect(sql.sql).toContain('learner_relationships');
      expect(sql.values).toContain('guardian');
      for (const purpose of [
        'emergency_contact',
        'payer',
        'sponsor',
        'pickup',
      ]) {
        expect(sql.values).not.toContain(purpose);
      }
    });

    it('narrowing only removes learners and never adds one', async () => {
      const p = world([rel(A, 'guardian'), rel(B, 'guardian')]);
      expect(
        await narrowLearnersForPath(
          p,
          T,
          undefined,
          PARENT_USER,
          [A],
          GUARDIAN_PATH_PROJECTION,
        ),
      ).toEqual([A]);
    });
  });

  describe('flag OFF (default)', () => {
    beforeEach(() => {
      delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    });

    it('changes nothing: legacy links disclose on every path and no relationship is read', async () => {
      const p = world([
        rel(A, 'guardian', { state: 'revoked' }),
        rel(B, 'emergency_contact'),
      ]);
      expect(await verdicts(p, A)).toEqual(every(true));
      expect(await verdicts(p, B)).toEqual(every(true));
      expect(
        await livePickupRelationship(
          p,
          { tenantId: T, userId: PARENT_USER },
          ORG_A,
          A,
          NOW,
        ),
      ).toBe(true);
      expect(p.learner_relationships.findMany).not.toHaveBeenCalled();
      expect(
        liveRelationshipExistsSql(
          T,
          Prisma.sql`child.id`,
          Prisma.sql`child.organization_id`,
          Prisma.sql`x`,
          GUARDIAN_PATH_PROJECTION,
        ),
      ).toBe(Prisma.empty);
    });
  });
});
