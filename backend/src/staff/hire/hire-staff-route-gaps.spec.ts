/**
 * D17-HIRE-001 on the older `POST /staff`: the school must be an active school
 * of the tenant, and the read on a completed replay names the school.
 */
import { resolveStaffProvisioningContext } from '../staff-provisioning-context.helper';
import { StaffCoreService } from '../staff-core.service';
import * as provisioning from '../staff-provisioning-context.helper';
import * as saga from '../../common/provisioning-saga.helper';
import { matches, Row, SCHOOL, TENANT } from './hire-world.spec-helper';

const school = (overrides: Row): Row => ({
  id: SCHOOL,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
  ...overrides,
});

describe('D17-HIRE-001 POST /staff', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['inactive', { is_active: false }],
    ['archived', { archived_at: new Date() }],
    ['a group and not a school', { type: 'group' }],
  ])('[D17-HIRE-001] refuses a school that is %s', async (_why, overrides) => {
    const prisma = {
      organizations: {
        findFirst: ({ where }: { where: Row }) =>
          Promise.resolve(
            [school(overrides)].find((row) => matches(row, where)) ?? null,
          ),
      },
      user_roles: {
        findMany: () =>
          Promise.resolve([{ role: 'admin', organization_id: null }]),
      },
    };
    await expect(
      resolveStaffProvisioningContext(
        prisma as never,
        'creator',
        TENANT,
        SCHOOL,
      ),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('[D17-HIRE-001] reads a completed replay for that school only', async () => {
    jest
      .spyOn(provisioning, 'resolveAuthorizedStaffProvisioning')
      .mockResolvedValue({ tenantId: TENANT, organizationId: SCHOOL });
    jest.spyOn(saga, 'beginBackendProvisioningSaga').mockResolvedValue({
      status: 'completed',
      accountId: 'account-1',
    } as never);
    const findFirst = jest.fn().mockResolvedValue({ id: 'staff-1' });
    const service = new StaffCoreService(
      { staff: { findFirst } } as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await service.create(
      {
        fullName: 'A',
        email: 'a@school.test',
        role: 'teacher',
        hireDate: '2026-01-05',
      },
      'creator',
      TENANT,
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: 'account-1',
      },
    });
  });
});
