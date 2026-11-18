import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EmploymentExitCustodyService } from './employment-exit-custody.service';
import { ListExitCustodyItemsQueryDto } from './dto/employment-exit-custody.dto';
import { ActorOrganizationScope } from '../common/organization-scope.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const STAFF = '33333333-3333-4333-8333-333333333333';
const EXIT = '55555555-5555-4555-8555-555555555555';
const SCOPE: ActorOrganizationScope = { tenantWide: true, organizationIds: [] };
const SCHOOL_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['99999999-9999-4999-8999-999999999999'],
};

function build(opts: { staff?: unknown; exit?: unknown } = {}) {
  const prisma: any = {
    staff: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.staff === undefined
            ? { id: STAFF, organization_id: ORG }
            : opts.staff,
        ),
    },
    employment_transitions: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.exit === undefined ? { id: EXIT } : opts.exit),
    },
    employment_exit_work_items: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  };
  return { service: new EmploymentExitCustodyService(prisma), prisma };
}

describe('FR-008 exit custody items are reported separately and resumably', () => {
  it('lists each item of one exit with tenant, staff and exit predicates', async () => {
    const items = [
      { id: 'a', item_kind: 'asset_return', status: 'open' },
      { id: 'b', item_kind: 'payslip_access', status: 'done' },
    ];
    const { service, prisma } = build();
    prisma.employment_exit_work_items.findMany.mockResolvedValueOnce(items);

    await expect(
      service.list(STAFF, EXIT, TENANT, SCOPE, { limit: 10, offset: 0 }),
    ).resolves.toEqual({ items });

    expect(prisma.employment_exit_work_items.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          staff_id: STAFF,
          exit_transition_id: EXIT,
        },
        take: 10,
        skip: 0,
      }),
    );
  });

  it('pages at no more than 100 items by default and refuses larger pages', async () => {
    const { service, prisma } = build();
    await service.list(STAFF, EXIT, TENANT, SCOPE, {});
    expect(
      prisma.employment_exit_work_items.findMany.mock.calls[0][0].take,
    ).toBe(50);

    const oversized = plainToInstance(ListExitCustodyItemsQueryDto, {
      limit: 101,
    });
    const errors = await validate(oversized);
    expect(errors.map((e) => e.property)).toContain('limit');
  });

  it('hides an exit or staff member outside the actor scope as not found', async () => {
    const outOfScope = build({ staff: null });
    await expect(
      outOfScope.service.list(STAFF, EXIT, TENANT, SCHOOL_SCOPE, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      outOfScope.prisma.employment_exit_work_items.findMany,
    ).not.toHaveBeenCalled();

    const noExit = build({ exit: null });
    await expect(
      noExit.service.list(STAFF, EXIT, TENANT, SCOPE, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      noExit.prisma.employment_exit_work_items.findMany,
    ).not.toHaveBeenCalled();
  });
});
