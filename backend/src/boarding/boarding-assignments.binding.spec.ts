/** J122/J123/J164 bound to the school-named approver adapter (feature-30
 * FR-022, FR-026; feature-06 FR-002, FR-009): the real modules, the real
 * adapter and two or more people, over one in-memory database.
 */
import { Logger } from '@nestjs/common';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import type { NamedApproverRequest } from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import { HrStaffAssignmentsModule } from '../staff/hr-staff-assignments.module';
import { HrStaffAssignmentsService } from '../staff/hr-staff-assignments.service';
import { hrAssignmentFixture } from '../staff/hr-staff-assignments.spec-helper';
import { AssignmentHistoryService } from './assignment-history.service';
import type { AssignmentContext } from './assignment-lifecycle.helper';
import { BoardingAssignmentsModule } from './boarding-assignments.module';
import { BoardingPlacementAssignmentsService } from './boarding-placement-assignments.service';
import { BoardingWelfareAssignmentsService } from './boarding-welfare-assignments.service';

// The decision's own second factor is proven on the real route
// (assignment-routes.repo-contract.test.ts, AC11); here it is live.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionElevation: () => Promise.resolve({ factorId: 'factor' }),
}));

// JOIN: employment.assignments is listed by approver-grants round 4. Delete this
// mock when that list is on the branch.
jest.mock('../approver-grants/approver-families', () => {
  const actual = jest.requireActual<{
    APPROVER_FAMILIES: readonly string[];
    APPROVER_OPERATION_PREFIX: string;
  }>('../approver-grants/approver-families');
  const APPROVER_FAMILIES = [
    ...actual.APPROVER_FAMILIES,
    'employment.assignments',
  ];
  return {
    APPROVER_FAMILIES,
    APPROVER_OPERATION_PREFIX: actual.APPROVER_OPERATION_PREFIX,
    approverOperation: (family: string) => {
      if (!APPROVER_FAMILIES.includes(family))
        throw new Error(`unlisted family ${family}`);
      return `${actual.APPROVER_OPERATION_PREFIX}${family}`;
    },
  };
});

const decision = {
  action: 'ISSUE' as const,
  prior_id: null,
  intent_id: 'intent-1',
  reason: 'School recorded duty',
  evidence_ref: 'paper-1',
  evidence_provenance: 'School recorded nomination',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
};
const kinds = [
  {
    name: 'welfare',
    listed: 'boarding.welfare_assignments',
    family: 'boarding.welfare.assignments' as const,
  },
  {
    name: 'placement',
    listed: 'boarding.placement_assignments',
    family: 'boarding.placement.assignments' as const,
  },
  {
    name: 'hr',
    listed: 'employment.assignments',
    family: 'employment.assignments' as const,
  },
];

function database() {
  const w = world();
  const assignments = hrAssignmentFixture();
  // The assigned person of every decision below is OTHER.
  assignments.tx.staff.findFirst.mockResolvedValue({
    id: 'staff-1',
    user_id: OTHER,
  });
  /** A writer that committed while this one waited for the school lock. */
  const onLock = { run: (): void => undefined };
  const tables = {
    ...w.db,
    ...assignments.tx,
    audit_logs: assignments.tx.audit_logs,
    $queryRaw: jest.fn((query: { text: string; values: unknown[] }) =>
      query.text.includes('clock_timestamp')
        ? w.db.$queryRaw(query)
        : Promise.resolve([{ id: 'locked-row' }]),
    ),
    $executeRaw: jest.fn(() => {
      onLock.run();
      return Promise.resolve(1);
    }),
  };
  const prisma = {
    ...tables,
    $transaction: jest.fn(
      (
        work: (tx: typeof tables) => Promise<unknown>,
        options?: { isolationLevel?: string },
      ) => {
        w.clock.isolation =
          options?.isolationLevel === 'Serializable'
            ? 'serializable'
            : 'read committed';
        return work(tables);
      },
    ),
  };
  const name = (
    family: string,
    personId = PERSON,
    overrides: Record<string, unknown> = {},
  ) =>
    w.nominated({
      principal_id: personId,
      operations: [`school.named_approver.${family}`],
      ...overrides,
    });
  return { w, assignments, prisma, name, onLock };
}

async function application(
  db: ReturnType<typeof database>,
  user: NonNullable<NamedApproverRequest['user']> = { tenant_id: TENANT },
) {
  const module = await Test.createTestingModule({
    imports: [BoardingAssignmentsModule, HrStaffAssignmentsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .compile();
  const contextId = ContextIdFactory.create();
  module.registerRequestByContextId({ user }, contextId);
  const options = { strict: false };
  return {
    module,
    welfare: await module.resolve(
      BoardingWelfareAssignmentsService,
      contextId,
      options,
    ),
    placement: await module.resolve(
      BoardingPlacementAssignmentsService,
      contextId,
      options,
    ),
    hr: await module.resolve(HrStaffAssignmentsService, contextId, options),
    history: await module.resolve(AssignmentHistoryService, contextId, options),
  };
}

const context = (actorId: string, schoolId = SCHOOL): AssignmentContext => ({
  tenantId: TENANT,
  schoolId,
  actorId,
  scope: { tenantWide: false, organizationIds: [SCHOOL, SIBLING] },
});

/** What a test changes in a decision. */
interface Changes {
  action?: 'ISSUE' | 'REVOKE';
  prior_id?: string;
  intent_id?: string;
  effective_from?: Date;
  staff_user_id?: string;
}

function decide(
  app: Awaited<ReturnType<typeof application>>,
  kind: string,
  actorId: string,
  schoolId = SCHOOL,
  changes: Changes = {},
) {
  const by = context(actorId, schoolId);
  const bed = {
    ...decision,
    dormitory_id: 'dorm-1',
    staff_user_id: OTHER,
    ...changes,
  };
  if (kind === 'welfare')
    return app.welfare.append(by, { ...bed, capability: 'WELFARE_READ' });
  if (kind === 'placement')
    return app.placement.append(by, { ...bed, capability: 'BOARDING_PLACE' });
  return app.hr.append(by, {
    ...decision,
    employment_id: 'employment-1',
    kind: 'department',
    target_id: 'department-1',
  });
}

const notNamed = {
  response: { code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED' },
};
const written = (db: ReturnType<typeof database>) =>
  db.assignments.assignments.length + db.assignments.audits.length;

describe('boarding and HR assignments answer to the school-named approver', () => {
  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterAll(() => jest.restoreAllMocks());

  it('the two boarding names it maps to are on the closed list of this branch', () => {
    const real = jest.requireActual<{ APPROVER_FAMILIES: readonly string[] }>(
      '../approver-grants/approver-families',
    );
    expect(real.APPROVER_FAMILIES).toEqual(
      expect.arrayContaining([
        'boarding.welfare_assignments',
        'boarding.placement_assignments',
      ]),
    );
  });

  describe.each(kinds)('$name', ({ name: kind, listed, family }) => {
    it('admits the person the school named, to decide and to read', async () => {
      const db = database();
      db.name(listed);
      const app = await application(db);
      await expect(decide(app, kind, PERSON)).resolves.toMatchObject({
        organization_id: SCHOOL,
      });
      expect(db.assignments.assignments).toHaveLength(1);
      // The double does not join endings; only the admission is under test here.
      db.assignments.tx.boarding_welfare_assignments.findMany.mockResolvedValue(
        [],
      );
      db.assignments.tx.boarding_placement_assignments.findMany.mockResolvedValue(
        [],
      );
      db.assignments.tx.hr_staff_assignments.findMany.mockResolvedValue([]);
      await expect(
        app.history.list(context(PERSON), family, { limit: 25 }),
      ).resolves.toMatchObject({ pagination: 'LIVE_KEYSET', data: [] });
      await app.module.close();
    });

    it('refuses the subject, even when named, and an unnamed person', async () => {
      const db = database();
      db.name(listed, OTHER);
      const app = await application(db);
      await expect(decide(app, kind, OTHER)).rejects.toMatchObject({
        response: { code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' },
      });
      await expect(decide(app, kind, ADMIN)).rejects.toMatchObject(notNamed);
      await expect(
        app.history.list(context(ADMIN), family, { limit: 25 }),
      ).rejects.toMatchObject(notNamed);
      expect(written(db)).toBe(0);
      await app.module.close();
    });

    it('refuses a nomination of another school and another tenant', async () => {
      const db = database();
      db.name(listed);
      const app = await application(db);
      await expect(decide(app, kind, PERSON, SIBLING)).rejects.toMatchObject(
        notNamed,
      );
      const foreign = await application(db, { tenant_id: FOREIGN });
      await expect(decide(foreign, kind, PERSON)).rejects.toMatchObject(
        notNamed,
      );
      expect(written(db)).toBe(0);
      await app.module.close();
      await foreign.module.close();
    });

    it('sees a revocation committed while it waited for the school lock', async () => {
      const db = database();
      const grant = db.name(listed);
      db.onLock.run = () => {
        db.w.db.access_grant_revocations.rows.push({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          grant_id: grant.id,
        });
      };
      const app = await application(db);
      await expect(decide(app, kind, PERSON)).rejects.toMatchObject(notNamed);
      expect(written(db)).toBe(0);
      await app.module.close();
    });

    it.each([
      ['self-issued', { granted_by: PERSON }],
      ['second-factor', { mfa_condition: 'REQUIRED' }],
    ])('refuses a %s nomination', async (_label, overrides) => {
      const db = database();
      db.name(listed, PERSON, overrides);
      const app = await application(db);
      await expect(decide(app, kind, PERSON)).rejects.toMatchObject(notNamed);
      expect(written(db)).toBe(0);
      await app.module.close();
    });

    it('refuses an impersonated session and a session with no tenant', async () => {
      const db = database();
      db.name(listed);
      for (const user of [
        { tenant_id: TENANT, actorSub: ADMIN },
        { tenant_id: null },
      ]) {
        const app = await application(db, user);
        await expect(decide(app, kind, PERSON)).rejects.toMatchObject(notNamed);
        await app.module.close();
      }
      expect(written(db)).toBe(0);
    });
  });

  describe.each(kinds.filter((each) => each.name !== 'hr'))(
    '$name: the assigned person in another spelling of their own id',
    ({ name: kind, listed }) => {
      // Hex letters: an all-digit id has only one spelling.
      const self = 'abcdef12-3456-4789-abcd-ef1234567890';
      const spellings = [
        self.toUpperCase(),
        'AbCdEf12-3456-4789-aBcD-eF1234567890',
      ];
      const selfRefused = {
        response: { code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' },
      };
      const prepare = () => {
        const db = database();
        db.w.db.profiles.rows.push({
          id: self,
          tenant_id: TENANT,
          status: 'active',
        });
        db.w.db.user_roles.rows.push({
          id: 'self-role',
          tenant_id: TENANT,
          organization_id: SCHOOL,
          user_id: self,
        });
        db.name(listed, self);
        db.name(listed, PERSON);
        // As the database answers: it matches any spelling, returns one.
        db.assignments.tx.staff.findFirst.mockResolvedValue({
          id: 'staff-1',
          user_id: self,
        });
        return db;
      };

      it.each(spellings)('refuses to approve for %s', async (spelling) => {
        const db = prepare();
        const app = await application(db);
        await expect(
          decide(app, kind, self, SCHOOL, { staff_user_id: spelling }),
        ).rejects.toMatchObject(selfRefused);
        expect(written(db)).toBe(0);
        await app.module.close();
      });

      it.each(spellings)('refuses to revoke for %s', async (spelling) => {
        const db = prepare();
        const app = await application(db);
        const issued = await decide(app, kind, PERSON, SCHOOL, {
          staff_user_id: self,
        });
        const before = written(db);
        await expect(
          decide(app, kind, self, SCHOOL, {
            action: 'REVOKE',
            prior_id: String(issued.id),
            intent_id: 'intent-2',
            effective_from: new Date('2026-06-01T00:00:00Z'),
            staff_user_id: spelling,
          }),
        ).rejects.toMatchObject(selfRefused);
        expect(written(db)).toBe(before);
        expect(db.assignments.endings).toHaveLength(0);
        await app.module.close();
      });
    },
  );

  it('compares one spelling of each id even when a caller passes a raw one', async () => {
    const self = 'abcdef12-3456-4789-abcd-ef1234567890';
    const db = database();
    db.assignments.tx.staff.findFirst.mockResolvedValue({
      id: 'staff-1',
      user_id: self.toUpperCase(),
    });
    db.w.db.profiles.rows.push({
      id: self,
      tenant_id: TENANT,
      status: 'active',
    });
    db.w.db.user_roles.rows.push({
      id: 'self-role',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: self,
    });
    db.name('employment.assignments', self);
    const app = await application(db);
    await expect(decide(app, 'hr', self)).rejects.toMatchObject({
      response: { code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' },
    });
    expect(written(db)).toBe(0);
    await app.module.close();
  });

  it.each(kinds)(
    '$name: a school lock wait past the transaction time is a stable refusal',
    async ({ name: kind, listed }) => {
      const db = database();
      db.name(listed);
      db.prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('Transaction already closed', {
          code: 'P2028',
          clientVersion: 'test',
        }),
      );
      const app = await application(db);
      await expect(decide(app, kind, PERSON)).rejects.toMatchObject({
        response: { code: 'ASSIGNMENT_VERSION_CONFLICT' },
      });
      await app.module.close();
    },
  );

  it('a nomination for one kind admits no other kind', async () => {
    const db = database();
    db.name('boarding.welfare_assignments');
    const app = await application(db);
    for (const kind of ['placement', 'hr'])
      await expect(decide(app, kind, PERSON)).rejects.toMatchObject(notNamed);
    expect(written(db)).toBe(0);
    await app.module.close();
  });

  it('writes nothing when the database clock cannot be read after the check', async () => {
    const db = database();
    db.name('boarding.welfare_assignments');
    db.w.db.$queryRaw
      .mockResolvedValueOnce([
        {
          epoch_ms: db.w.clock.now.getTime(),
          isolation: 'read committed',
        },
      ])
      .mockResolvedValueOnce([]);
    const app = await application(db);
    await expect(decide(app, 'welfare', PERSON)).rejects.toMatchObject(
      notNamed,
    );
    expect(written(db)).toBe(0);
    await app.module.close();
  });
});
