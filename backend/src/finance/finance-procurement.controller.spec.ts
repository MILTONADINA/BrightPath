import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { FinanceProcurementController } from './finance-procurement.controller';
import { FinanceProcurementService } from './finance-procurement.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'u-1' } } as unknown as Request;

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
    expect(svc.stats).toHaveBeenCalledWith('u-1');
    await controller.listOrders(req);
    expect(svc.listOrders).toHaveBeenCalledWith('u-1');
    await controller.listSuppliers(req);
    expect(svc.listSuppliers).toHaveBeenCalledWith('u-1');
  });

  it('listRequisitions parses limit (default 20 on NaN)', async () => {
    await controller.listRequisitions(req, '50');
    expect(svc.listRequisitions).toHaveBeenCalledWith('u-1', 50);
    await controller.listRequisitions(req, 'x');
    expect(svc.listRequisitions).toHaveBeenCalledWith('u-1', 20);
    await controller.listRequisitions(req);
    expect(svc.listRequisitions).toHaveBeenCalledWith('u-1', 20);
  });

  it('create / update requisition delegate', async () => {
    const dto = {
      title: 't',
      category: 'c',
      estimated_cost: 1,
      priority: 'low',
    };
    await controller.createRequisition(req, dto);
    expect(svc.createRequisition).toHaveBeenCalledWith('u-1', dto);
    await controller.updateRequisition(req, 'r-1', { status: 'approved' });
    expect(svc.updateRequisitionStatus).toHaveBeenCalledWith('u-1', 'r-1', {
      status: 'approved',
    });
  });

  it('falls back to empty sub when JWT has none', async () => {
    await controller.stats({ user: {} } as unknown as Request);
    expect(svc.stats).toHaveBeenCalledWith('');
  });
});
