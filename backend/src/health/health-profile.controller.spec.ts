import { Test, TestingModule } from '@nestjs/testing';
import { HealthProfileController } from './health-profile.controller';
import { HealthProfileService } from './health-profile.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('HealthProfileController', () => {
  let controller: HealthProfileController;
  const service = {
    getProfile: jest
      .fn()
      .mockResolvedValue({
        clinicVisits: [],
        immunizations: [],
        medicalRecord: null,
      }),
  };
  const req = { user: { sub: 'user-1' } } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthProfileController],
      providers: [{ provide: HealthProfileService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(HealthProfileController);
  });

  afterEach(() => jest.clearAllMocks());

  it('getProfile delegates with caller sub + studentId', async () => {
    const result = await controller.getProfile('stu-1', req);
    expect(service.getProfile).toHaveBeenCalledWith('user-1', 'stu-1');
    expect(result).toEqual({
      clinicVisits: [],
      immunizations: [],
      medicalRecord: null,
    });
  });
});
