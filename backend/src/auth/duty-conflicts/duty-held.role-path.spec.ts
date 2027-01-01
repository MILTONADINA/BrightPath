import {
  conflictingRoles,
  ROLE_CAPABILITIES,
  ROLE_DUTY_CONFLICTS,
  type SchoolRole,
} from '../role-grants/first-school-role.catalogue';
import { createPrismaGrantStore } from '../principal-grant.store';
import { pinClockToNow, T1 } from '../principal-capabilities.spec-helper';
import { assertGrantKeepsDutiesApart } from './duty-grant-check.helper';
import {
  CONFLICT,
  SCHOOL_A,
  TEACHER,
  type Database,
  database,
  schoolGrant,
  tenantGrant,
  RULE,
  SCHOOL_OP,
} from './duty-held.spec-helper';
import { injectedPrisma } from './injected-double.spec-helper';

/** An operation `role` holds and `other` does not. */
const only = (role: SchoolRole, other: SchoolRole) =>
  ROLE_CAPABILITIES[role].filter(
    (op) => !(ROLE_CAPABILITIES[other] as readonly string[]).includes(op),
  )[0];

/** The call the role path has to add, over the whole database double. */
async function roleCheck(data: Database, requested: SchoolRole = 'teacher') {
  const prisma = await injectedPrisma(data.db);
  return assertGrantKeepsDutiesApart(createPrismaGrantStore(prisma), {
    tenantId: T1,
    principalId: TEACHER,
    organizationId: SCHOOL_A,
    operations: ROLE_CAPABILITIES[requested],
    at: new Date(),
  });
}

describe('J168 r2 AC3 the check the role path must call (FR-019)', () => {
  pinClockToNow();
  it('FR-019 refuses a duplicate school side extended tenant-wide beside the tenant counterpart', async () => {
    const data = database({
      held: [schoolGrant(), tenantGrant()],
      schools: { [SCHOOL_A]: [RULE] },
    });
    const store = createPrismaGrantStore(await injectedPrisma(data.db));
    await expect(
      assertGrantKeepsDutiesApart(store, {
        tenantId: T1,
        principalId: TEACHER,
        organizationId: null,
        operations: [SCHOOL_OP],
        at: new Date(),
      }),
    ).rejects.toMatchObject(CONFLICT);
  });
  const held = () => [
    schoolGrant({ operations: [...ROLE_CAPABILITIES.school_administrator] }),
  ];

  it('J168 r2 AC3 a store that cannot read the whole set refuses', async () => {
    const attempt = assertGrantKeepsDutiesApart(
      {
        findLiveGrantSet: () =>
          Promise.resolve({ grants: [], complete: false }),
        dutyConflicts: () => Promise.resolve([]),
      },
      {
        tenantId: T1,
        principalId: TEACHER,
        organizationId: SCHOOL_A,
        operations: ROLE_CAPABILITIES.teacher,
        at: new Date(),
      },
    );
    await expect(attempt).rejects.toMatchObject(CONFLICT);
  });

  const adminOnly = only('school_administrator', 'teacher');
  const teacherOnly = only('teacher', 'school_administrator');

  it.each(ROLE_DUTY_CONFLICTS)(
    'J168 r2 AC3 refuses the constant pair %s and %s once it is published',
    async (first, second) => {
      const pair = {
        operation_a: only(first, second),
        operation_b: only(second, first),
      };
      expect(pair.operation_a).toBeDefined();
      expect(pair.operation_b).toBeDefined();
      const data = database({
        platform: [pair],
        held: [schoolGrant({ operations: [...ROLE_CAPABILITIES[first]] })],
      });
      await expect(roleCheck(data, second)).rejects.toMatchObject(CONFLICT);
    },
  );

  it('J168 r2 AC3 refuses a published pair the constant list allows', async () => {
    expect(conflictingRoles('teacher')).not.toContain('school_administrator');
    const data = database({
      platform: [{ operation_a: adminOnly, operation_b: teacherOnly }],
      held: held(),
    });
    await expect(roleCheck(data)).rejects.toMatchObject(CONFLICT);
  });

  it('J168 r2 AC3 allows the second role after the first is revoked by its fact', async () => {
    const rows = held();
    const data = database({
      platform: [{ operation_a: adminOnly, operation_b: teacherOnly }],
      held: rows,
      revoked: [{ tenant_id: T1, grant_id: rows[0].id }],
    });
    await expect(roleCheck(data)).resolves.toBeUndefined();
  });
});
