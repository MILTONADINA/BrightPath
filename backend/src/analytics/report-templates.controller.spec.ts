import { Test, TestingModule } from '@nestjs/testing';
import { ReportTemplatesController } from './report-templates.controller';
import { ReportTemplatesService } from './report-templates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  FeatureEntitlementGuard,
  REQUIRED_ENTITLEMENT_KEY,
} from '../entitlements/feature-entitlement.guard';

describe('ReportTemplatesController', () => {
  let controller: ReportTemplatesController;

  const mockService = {
    list: jest.fn().mockResolvedValue([]),
    create: jest.fn().mockResolvedValue({ id: 'r1' }),
    update: jest.fn().mockResolvedValue({ id: 'r1' }),
    remove: jest.fn().mockResolvedValue({ success: true }),
  };
  const tenantWideReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportTemplatesController],
      providers: [{ provide: ReportTemplatesService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ReportTemplatesController>(
      ReportTemplatesController,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('is backend-gated by the custom_reports entitlement', () => {
    const guards =
      (Reflect.getMetadata(GUARDS_METADATA, ReportTemplatesController) as
        Array<{ name?: string }> | undefined) ?? [];
    expect(guards.map((guard) => guard.name)).toContain(
      'FeatureEntitlementGuard',
    );
    expect(
      Reflect.getMetadata(REQUIRED_ENTITLEMENT_KEY, ReportTemplatesController),
    ).toBe('custom_reports');
  });

  it('delegates list with the authenticated tenant and the page window', async () => {
    mockService.list.mockResolvedValueOnce({
      data: [{ id: 'r1' }],
      meta: { limit: 5, hasMore: false, nextCursor: null },
    });
    const res = await controller.getReportTemplates(
      { limit: 5 },
      tenantWideReq,
    );
    expect(res.data).toEqual([{ id: 'r1' }]);
    expect(mockService.list).toHaveBeenCalledWith('tenant-1', { limit: 5 });
  });

  it('delegates create to the service', async () => {
    await controller.createReportTemplate(
      { name: 'X' },
      { sub: 'user-1' },
      tenantWideReq,
    );
    expect(mockService.create).toHaveBeenCalledWith('tenant-1', 'user-1', {
      name: 'X',
    });
  });

  it('delegates update to the service', async () => {
    await controller.updateReportTemplate('r1', { name: 'Y' }, tenantWideReq);
    expect(mockService.update).toHaveBeenCalledWith('tenant-1', 'r1', {
      name: 'Y',
    });
  });

  it('delegates delete to the service', async () => {
    await controller.deleteReportTemplate('r1', tenantWideReq);
    expect(mockService.remove).toHaveBeenCalledWith('tenant-1', 'r1');
  });

  it('rejects school-scoped report-template mutation', async () => {
    const schoolReq = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      organizationScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    } as never;

    expect(() =>
      controller.updateReportTemplate('r1', { name: 'No' }, schoolReq),
    ).toThrow(/tenant-wide authority/i);
    expect(mockService.update).not.toHaveBeenCalled();
  });
});
