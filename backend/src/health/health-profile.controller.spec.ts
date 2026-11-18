import { Test, TestingModule } from '@nestjs/testing';
import { HealthProfileController } from './health-profile.controller';
import { HealthProfileService } from './health-profile.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('HealthProfileController', () => {
  let controller: HealthProfileController;
  const service = {
    getProfile: jest.fn().mockResolvedValue({
      clinicVisits: [],
      immunizations: [],
      medicalRecord: null,
    }),
  };
  // R72: PHI reads are AWAITED-audited via logAwait (durable on serverless).
  const audit = { log: jest.fn(), logAwait: jest.fn() };
  const req = {
    user: { sub: 'user-1', tenant_id: 't1' },
    organizationScope: { tenantWide: false, organizationIds: ['school-a'] },
  } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthProfileController],
      providers: [
        { provide: HealthProfileService, useValue: service },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(HealthProfileController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getProfile delegates with JWT tenant, student and route scope', async () => {
    const result = await controller.getProfile('stu-1', req);
    expect(service.getProfile).toHaveBeenCalledWith(
      't1',
      'stu-1',
      expect.objectContaining({ organizationIds: ['school-a'] }),
      'user-1',
    );
    expect(result).toEqual({
      clinicVisits: [],
      immunizations: [],
      medicalRecord: null,
    });
  });

  it('R72: writes an awaited PHI READ audit for the decrypted profile', async () => {
    await controller.getProfile('stu-1', req);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        resourceType: 'HealthProfile',
        resourceId: 'stu-1',
        userId: 'user-1',
        tenantId: 't1',
      }),
    );
  });
});
