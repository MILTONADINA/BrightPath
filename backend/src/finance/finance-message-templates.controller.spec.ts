import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceMessageTemplatesController } from './finance-message-templates.controller';
import { FinanceMessageTemplatesService } from './finance-message-templates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = {
  user: { sub: 'u-1', tenant_id: 'tenant-1' },
  organizationScope: { tenantWide: true, organizationIds: [] },
} as RoleScopedRequest;

describe('FinanceMessageTemplatesController', () => {
  let controller: FinanceMessageTemplatesController;
  let svc: jest.Mocked<FinanceMessageTemplatesService>;

  beforeEach(async () => {
    svc = {
      list: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({}),
      update: jest.fn().mockResolvedValue({}),
      remove: jest.fn().mockResolvedValue({ success: true }),
    } as unknown as jest.Mocked<FinanceMessageTemplatesService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceMessageTemplatesController],
      providers: [{ provide: FinanceMessageTemplatesService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceMessageTemplatesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates list (with type)/create/update/remove', async () => {
    await controller.list(req, { type: 'sms' });
    expect(svc.list).toHaveBeenCalledWith('u-1', { type: 'sms' });
    await controller.create(req, { name: 'T', type: 'sms', body: 'B' });
    expect(svc.create).toHaveBeenCalledWith('u-1', {
      name: 'T',
      type: 'sms',
      body: 'B',
    });
    await controller.update(req, 'm-1', { name: 'N' });
    expect(svc.update).toHaveBeenCalledWith('u-1', 'm-1', { name: 'N' });
    await controller.remove(req, 'm-1');
    expect(svc.remove).toHaveBeenCalledWith('u-1', 'm-1');
  });

  it('denies a school-scoped caller before reading tenant-global templates', async () => {
    expect(() =>
      controller.list({
        user: { sub: 'u-1', tenant_id: 'tenant-1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      } as RoleScopedRequest),
    ).toThrow(ForbiddenException);
    expect(svc.list).not.toHaveBeenCalled();
  });
});
