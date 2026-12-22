import {
  conflictingRoles,
  ROLE_CAPABILITIES,
} from '../role-grants/first-school-role.catalogue';
import { type RoleGrantTx } from '../role-grants/role-grant-rules.helper';
import {
  createPrismaGrantStore,
  type GrantClient,
} from '../principal-grant.store';
import { pinClockToNow, T1 } from '../principal-capabilities.spec-helper';
import { assertGrantKeepsDutiesApart } from './duty-grant-check.helper';
import {
  CONFLICT,
  SCHOOL_A,
  TEACHER,
  database,
  schoolGrant,
} from './duty-held.spec-helper';

const adminOnly = ROLE_CAPABILITIES.school_administrator.filter(
  (op) => !(ROLE_CAPABILITIES.teacher as readonly string[]).includes(op),
)[0];
const teacherOnly = ROLE_CAPABILITIES.teacher.filter(
  (op) =>
    !(ROLE_CAPABILITIES.school_administrator as readonly string[]).includes(op),
)[0];

/** The call the role path has to add, on the client type it holds. */
function roleCheck(data: ReturnType<typeof database>) {
  const tx = data.db as unknown as RoleGrantTx;
  return assertGrantKeepsDutiesApart(
    createPrismaGrantStore(tx as GrantClient),
    {
      tenantId: T1,
      principalId: TEACHER,
      organizationId: SCHOOL_A,
      operations: ROLE_CAPABILITIES.teacher,
      at: new Date(),
    },
  );
}

describe('J168 r2 AC3 the check the role path must call (FR-019)', () => {
  pinClockToNow();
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
