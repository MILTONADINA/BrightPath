import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { FinanceProcurementController } from './finance-procurement.controller';
import { FinanceProcurementService } from './finance-procurement.service';
import { RequisitionPageQueryDto } from './dto/requisition-page-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

const scope: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['org-1'],
};
const req = {
  user: { sub: 'u-1' },
  organizationScope: scope,
} as unknown as RoleScopedRequest;

describe('FinanceProcurementController', () => {
  let controller: FinanceProcurementController;
  let svc: jest.Mocked<FinanceProcurementService>;

  beforeEach(async () => {
    svc = {
      stats: jest.fn().mockResolvedValue({}),
      listRequisitions: jest.fn().mockResolvedValue([]),
      createRequisition: jest.fn().mockResolvedValue({}),
      updateRequisitionStatus: jest.fn().mockResolvedValue({}),
      listOrders: jest.fn().mockResolvedValue([]),
      listSuppliers: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceProcurementService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceProcurementController],
      providers: [{ provide: FinanceProcurementService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceProcurementController);
  });

  afterEach(() => jest.clearAllMocks());

  it('stats / orders / suppliers delegate with the sub', async () => {
    await controller.stats(req);
    expect(svc.stats).toHaveBeenCalledWith('u-1', scope);
    await controller.listOrders(req);
    expect(svc.listOrders).toHaveBeenCalledWith('u-1', scope);
    await controller.listSuppliers(req);
    expect(svc.listSuppliers).toHaveBeenCalledWith('u-1', scope);
  });

  it('listRequisitions forwards the bounded limit and cursor', async () => {
    await controller.listRequisitions(req, { limit: 50 });
    expect(svc.listRequisitions).toHaveBeenCalledWith(
      'u-1',
      50,
      scope,
      undefined,
    );
    await controller.listRequisitions(req, { limit: 5, after: 'cursor-1' });
    expect(svc.listRequisitions).toHaveBeenCalledWith(
      'u-1',
      5,
      scope,
      'cursor-1',
    );
    await controller.listRequisitions(req, {});
    expect(svc.listRequisitions).toHaveBeenLastCalledWith(
      'u-1',
      20,
      scope,
      undefined,
    );
  });

  it('rejects a non-numeric or unbounded requisition page size', () => {
    for (const limit of ['x', 0, 101, 9999]) {
      const dto = plainToInstance(RequisitionPageQueryDto, { limit });
      expect(validateSync(dto).length).toBeGreaterThan(0);
    }
    expect(
      validateSync(plainToInstance(RequisitionPageQueryDto, { limit: 100 }))
        .length,
    ).toBe(0);
  });

  it('create / update requisition delegate', async () => {
    const dto = {
      title: 't',
      category: 'c',
      estimated_cost: '1.00',
      priority: 'low',
    };
    await controller.createRequisition(req, dto);
    expect(svc.createRequisition).toHaveBeenCalledWith('u-1', dto, scope);
    await controller.updateRequisition(req, 'r-1', { status: 'approved' });
    expect(svc.updateRequisitionStatus).toHaveBeenCalledWith(
      'u-1',
      'r-1',
      { status: 'approved' },
      scope,
    );
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.stats(
        requestFixture({
          user: {},
          organizationScope: scope,
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.stats).not.toHaveBeenCalled();
  });
});
