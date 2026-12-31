import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FinanceInvoiceOpsController } from './finance-invoice-ops.controller';
import { FinanceInvoiceOpsService } from './finance-invoice-ops.service';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';

const req = {
  user: { sub: 'u-1', tenant_id: 'tenant-1' },
  authorizedRoleRows: [{ role: 'finance', organization_id: 'school-1' }],
  organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
} as unknown as RoleScopedRequest;

describe('FinanceInvoiceOpsController', () => {
  let controller: FinanceInvoiceOpsController;
  let ops: jest.Mocked<FinanceInvoiceOpsService>;

  beforeEach(async () => {
    ops = {
      exportInvoices: jest.fn().mockResolvedValue([]),
      bulkGenerate: jest.fn().mockResolvedValue({ created: 0, failed: 0 }),
      getPdfData: jest.fn().mockResolvedValue(null),
    } as unknown as jest.Mocked<FinanceInvoiceOpsService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceInvoiceOpsController],
      providers: [
        { provide: FinanceInvoiceOpsService, useValue: ops },
        { provide: FinanceCollectionCapabilityService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceInvoiceOpsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('exportInvoices passes the date range', async () => {
    await controller.exportInvoices(req, {
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
    });
    expect(ops.exportInvoices).toHaveBeenCalledWith(
      'u-1',
      '2026-01-01',
      '2026-12-31',
      req.organizationScope,
    );
  });

  it('bulkInvoices delegates with a numeric stamp', async () => {
    const dto = {
      studentIds: ['s1'],
      academicYearId: 'ay1',
      feeStructureIds: ['f1'],
      dueDate: '2026-07-31',
    };
    await controller.bulkInvoices(req, dto);
    expect(ops.bulkGenerate).toHaveBeenCalledWith(
      'u-1',
      dto,
      expect.any(Number),
      undefined,
      { tenantId: 'tenant-1', scope: req.organizationScope },
    );
  });

  it('pdfData delegates by id', async () => {
    await controller.pdfData(req, 'inv-1');
    expect(ops.getPdfData).toHaveBeenCalledWith(
      'u-1',
      'inv-1',
      req.organizationScope,
    );
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.exportInvoices(requestFixture({ user: {} }), {}),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(ops.exportInvoices).not.toHaveBeenCalled();
  });
});
