/**
 * FR-010 (BP-BLUEPRINT-0501-ASSIGNMENT-001): a staff-to-leaf assignment is one
 * effective-dated authorized transition; directory presence grants nothing;
 * with two leaf assignments and one revoked, only the still-current one
 * permits its exact operation and neither grants a third leaf. Not yet run.
 */
import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertCurrentAssignment,
  assertLeafAuthority,
} from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationStaffAssignmentsService } from './organization-staff-assignments.service';
import {
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  LEAF_C,
  TENANT,
  assignment,
  createAuthorityPrisma,
  grantRole,
  serializationFailure,
  statusOf,
} from './organization-authority.spec-fixture';

const LEAF_ADMIN = '20000000-0000-4000-8000-000000000001';
const STAFF = '20000000-0000-4000-8000-000000000002';
const admin = {
  tenantId: TENANT,
  userId: LEAF_ADMIN,
  secondFactorVerified: true,
};
const staff = { tenantId: TENANT, userId: STAFF, secondFactorVerified: true };
const INTENT = '20000000-0000-4000-8000-0000000000aa';

function setup() {
  const prisma = createAuthorityPrisma();
  grantRole(prisma, LEAF_ADMIN, LEAF_A, 'principal');
  prisma.staff.rows.push({
    id: 's1',
    tenant_id: TENANT,
    organization_id: GROUP_ROOT,
    user_id: STAFF,
  });
  return { prisma, service: new OrganizationStaffAssignmentsService(prisma) };
}

const create = (
  organization_id = LEAF_A,
  extra: Record<string, unknown> = {},
) => ({
  organization_id,
  intent_id: INTENT,
  staff_user_id: STAFF,
  operation_id: OPS.COMMUNICATION_COMPOSE,
  effective_from: '2026-01-01T00:00:00Z',
  ...extra,
});

describe('FR-010 staff-to-leaf assignment', () => {
  let restore: (() => void) | undefined;
  beforeEach(() => {
    restore = overrideInstitutionAuthorityForTest({
      [OPS.STAFF_ASSIGNMENT_CREATE]: ['principal'],
      [OPS.STAFF_ASSIGNMENT_REVOKE]: ['principal'],
      [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
    });
  });
  afterEach(() => restore?.());

  it('creates one effective-dated transition with an in-transaction audit row', async () => {
    const { prisma, service } = setup();
    const row = await service.create(admin, create());
    expect(row).toMatchObject({
      organization_id: LEAF_A,
      staff_user_id: STAFF,
      operation_id: OPS.COMMUNICATION_COMPOSE,
    });
    expect(prisma.audit_logs.rows).toHaveLength(1);
    expect(prisma.audit_logs.rows[0]).toMatchObject({
      action: 'staff_assignment.created',
      tenant_id: TENANT,
      school_id: LEAF_A,
    });
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'Serializable',
    });
  });

  it('replays the same intent and refuses a different body under it', async () => {
    const { service } = setup();
    const first = await service.create(admin, create());
    expect(await service.create(admin, create())).toEqual(first);
    expect(
      await statusOf(
        service.create(
          admin,
          create(LEAF_A, { effective_from: '2026-02-01T00:00:00Z' }),
        ),
      ),
    ).toEqual({
      status: 409,
      code: 'INSTITUTION_AUTHORITY.INTENT.CONFLICT',
    });
  });

  it('requires effective_from before effective_to', async () => {
    const { service } = setup();
    const res = await statusOf(
      service.create(
        admin,
        create(LEAF_A, { effective_to: '2026-01-01T00:00:00Z' }),
      ),
    );
    expect(res).toEqual({
      status: 400,
      code: 'INSTITUTION_AUTHORITY.ASSIGNMENT.INTERVAL_INVALID',
    });
  });

  it('refuses an overlapping window (409) and maps a serialization race to 409', async () => {
    const { prisma, service } = setup();
    assignment(prisma, {
      organization_id: LEAF_A,
      staff_user_id: STAFF,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: new Date('2025-06-01'),
    });
    expect((await statusOf(service.create(admin, create()))).status).toBe(409);
    prisma.staff_leaf_assignments.rows.length = 0;
    prisma.$transaction.mockRejectedValueOnce(serializationFailure());
    expect(await statusOf(service.create(admin, create()))).toEqual({
      status: 409,
      code: 'INSTITUTION_AUTHORITY.CONCURRENT_CHANGE',
    });
  });

  it('denies a group-root role row and a leaf the admin does not hold (403)', async () => {
    const { prisma, service } = setup();
    grantRole(prisma, LEAF_ADMIN, GROUP_ROOT, 'principal');
    expect((await statusOf(service.create(admin, create(LEAF_B)))).status).toBe(
      403,
    );
    expect(
      (await statusOf(service.create(admin, create(GROUP_ROOT)))).status,
    ).toBe(404);
  });

  it('treats directory presence as nothing: a staff row alone permits no operation', async () => {
    const { prisma } = setup();
    grantRole(prisma, STAFF, LEAF_A, 'teacher');
    const res = await statusOf(
      assertLeafAuthority(prisma, staff, LEAF_A, OPS.COMMUNICATION_COMPOSE),
    );
    expect(res).toEqual({
      status: 403,
      code: 'INSTITUTION_AUTHORITY.ASSIGNMENT.NOT_CURRENT',
    });
  });

  it('with A revoked and B current, only B permits its exact operation and C is never reached', async () => {
    const { prisma, service } = setup();
    grantRole(prisma, LEAF_ADMIN, LEAF_B, 'principal');
    const a = await service.create(admin, create(LEAF_A));
    await service.create(
      admin,
      create(LEAF_B, { intent_id: '20000000-0000-4000-8000-0000000000bb' }),
    );
    await service.revoke(admin, a.id, {
      organization_id: LEAF_A,
      intent_id: '20000000-0000-4000-8000-0000000000cc',
      reason: 'moved',
    });

    const at = new Date('2026-06-01');
    expect(
      (
        await statusOf(
          assertCurrentAssignment(
            prisma,
            staff,
            LEAF_A,
            OPS.COMMUNICATION_COMPOSE,
            at,
          ),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await statusOf(
          assertCurrentAssignment(
            prisma,
            staff,
            LEAF_B,
            OPS.COMMUNICATION_COMPOSE,
            at,
          ),
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await statusOf(
          assertCurrentAssignment(
            prisma,
            staff,
            LEAF_B,
            OPS.COMMUNICATION_DISPATCH,
            at,
          ),
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await statusOf(
          assertCurrentAssignment(
            prisma,
            staff,
            LEAF_C,
            OPS.COMMUNICATION_COMPOSE,
            at,
          ),
        )
      ).status,
    ).toBe(403);
  });

  it('revocation is idempotent by intent and a second revocation conflicts', async () => {
    const { service } = setup();
    const a = await service.create(admin, create());
    const dto = {
      organization_id: LEAF_A,
      intent_id: '20000000-0000-4000-8000-0000000000dd',
      reason: 'left',
    };
    const first = await service.revoke(admin, a.id, dto);
    expect(await service.revoke(admin, a.id, dto)).toEqual(first);
    const other = { ...dto, intent_id: '20000000-0000-4000-8000-0000000000ee' };
    expect((await statusOf(service.revoke(admin, a.id, other))).status).toBe(
      409,
    );
  });

  it('an expired window no longer permits the operation', async () => {
    const { prisma } = setup();
    assignment(prisma, {
      organization_id: LEAF_A,
      staff_user_id: STAFF,
      operation_id: OPS.COMMUNICATION_COMPOSE,
      effective_from: new Date('2026-01-01'),
      effective_to: new Date('2026-03-01'),
    });
    const res = await statusOf(
      assertCurrentAssignment(
        prisma,
        staff,
        LEAF_A,
        OPS.COMMUNICATION_COMPOSE,
        new Date('2026-03-01'),
      ),
    );
    expect(res.status).toBe(403);
  });
});
