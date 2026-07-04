import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { PlatformBulkController } from './platform-bulk.controller';
import { PlatformBulkService } from './platform-bulk.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = { user: { sub: 'admin-1' } } as unknown as Request;

describe('PlatformBulkController', () => {
  let controller: PlatformBulkController;
  let service: jest.Mocked<PlatformBulkService>;

  beforeEach(async () => {
    service = {
      sendBulkEmail: jest.fn().mockResolvedValue({ sent: 2 }),
      upgradePlan: jest.fn().mockResolvedValue({ updated: 2 }),
      rolloutFeature: jest.fn().mockResolvedValue({ updated: 2 }),
    } as unknown as jest.Mocked<PlatformBulkService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformBulkController],
      providers: [{ provide: PlatformBulkService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(PlatformBulkController);
  });

  afterEach(() => jest.clearAllMocks());

  it('sendBulkEmail forwards the DTO fields + the JWT sub as actor', async () => {
    const res = await controller.sendBulkEmail(req, {
      tenantIds: ['t1', 't2'],
      subject: 'Hello',
      body: 'Body',
    });
    expect(service.sendBulkEmail).toHaveBeenCalledWith(
      ['t1', 't2'],
      'Hello',
      'Body',
      'admin-1',
    );
    expect(res).toEqual({ sent: 2 });
  });

  it('upgradePlan forwards tenantIds + tier', async () => {
    await controller.upgradePlan({ tenantIds: ['t1'], tier: 'pro' });
    expect(service.upgradePlan).toHaveBeenCalledWith(['t1'], 'pro');
  });

  it('rolloutFeature forwards tenantIds + feature + enabled', async () => {
    await controller.rolloutFeature({
      tenantIds: ['t1'],
      feature: 'messaging',
      enabled: true,
    });
    expect(service.rolloutFeature).toHaveBeenCalledWith(
      ['t1'],
      'messaging',
      true,
    );
  });
});
