import { overrideInstitutionAuthorityForTest } from './organization-authority.spec-fixture';
import { INSTITUTION_AUTHORITY_OPERATIONS as OPS } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationStaffAssignmentsService } from './organization-staff-assignments.service';
import {
  GROUP_ROOT,
  LEAF_A,
  LEAF_B,
  TENANT,
  createAuthorityPrisma,
  grantRole,
  statusOf,
} from './organization-authority.spec-fixture';

const ADMIN = '21000000-0000-4000-8000-000000000001';
const STAFF = '21000000-0000-4000-8000-000000000002';
const admin = { tenantId: TENANT, userId: ADMIN, secondFactorVerified: true };
let seq = 0;
const uuid = () => `21000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`;

function setup() {
  const prisma = createAuthorityPrisma();
  grantRole(prisma, ADMIN, LEAF_A, 'principal');
  prisma.staff.rows.push({
    id: 's1',
    tenant_id: TENANT,
    organization_id: GROUP_ROOT,
    user_id: STAFF,
  });
  return { prisma, service: new OrganizationStaffAssignmentsService(prisma) };
}
const create = (extra: Record<string, unknown> = {}) =>
  ({
    organization_id: LEAF_A,
    intent_id: uuid(),
    staff_user_id: STAFF,
    operation_id: OPS.COMMUNICATION_COMPOSE,
    effective_from: '2026-01-01T00:00:00Z',
    ...extra,
  }) as any;

let restore: (() => void) | undefined;
beforeEach(() => {
  restore = overrideInstitutionAuthorityForTest({
    [OPS.STAFF_ASSIGNMENT_CREATE]: ['principal'],
    [OPS.STAFF_ASSIGNMENT_REVOKE]: ['principal'],
    [OPS.STAFF_ASSIGNMENT_READ]: ['principal'],
    [OPS.COMMUNICATION_COMPOSE]: ['teacher'],
  });
});
afterEach(() => restore?.());

describe('OrganizationStaffAssignmentsService branches', () => {
  it('refuses an assignment for a user who is not staff in the tenant', async () => {
    const { prisma, service } = setup();
    const res = await statusOf(
      service.create(
        admin,
        create({ staff_user_id: '21000000-0000-4000-8000-0000000000ff' }),
      ),
    );
    expect(res.status).toBe(404);
    expect(prisma.staff_leaf_assignments.rows).toHaveLength(0);
  });

  it('revoke is not found for an unknown assignment', async () => {
    const { service } = setup();
    expect(
      (
        await statusOf(
          service.revoke(admin, uuid(), {
            organization_id: LEAF_A,
            intent_id: uuid(),
            reason: 'x',
          } as any),
        )
      ).status,
    ).toBe(404);
  });

  it('revoke loses the compare-and-set to a concurrent revocation and conflicts', async () => {
    const { prisma, service } = setup();
    const a = await service.create(admin, create());
    prisma.staff_leaf_assignments.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    expect(
      await statusOf(
        service.revoke(admin, a.id, {
          organization_id: LEAF_A,
          intent_id: uuid(),
          reason: 'x',
        } as any),
      ),
    ).toMatchObject({ status: 409 });
    expect(
      prisma.audit_logs.rows.filter(
        (r: any) => r.action === 'staff_assignment.revoked',
      ),
    ).toHaveLength(0);
  });

  it('lists only the authorized leaf with cursor paging and the total', async () => {
    const { service } = setup();
    const first = await service.create(admin, create());
    await service.create(
      admin,
      create({ operation_id: OPS.STAFF_ASSIGNMENT_READ }),
    );
    const page = await service.list(admin, {
      organization_id: LEAF_A,
      limit: 1,
    } as any);
    expect(page.data).toHaveLength(1);
    expect(page.meta).toMatchObject({ total: 2, limit: 1, hasMore: true });
    const next = await service.list(admin, {
      organization_id: LEAF_A,
      limit: 5,
      after: page.meta.nextCursor,
    } as any);
    expect(next.data).toHaveLength(1);
    expect(next.data[0].id).not.toBe(page.data[0].id);
    expect([page.data[0].id, next.data[0].id]).toContain(first.id);
  });

  it('listing a leaf the actor holds no read grant for is refused', async () => {
    const { service } = setup();
    expect(
      (await statusOf(service.list(admin, { organization_id: LEAF_B } as any)))
        .status,
    ).toBeGreaterThanOrEqual(403);
  });
});
