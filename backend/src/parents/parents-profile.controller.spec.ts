import { Test, TestingModule } from '@nestjs/testing';
import { ParentsProfileController } from './parents-profile.controller';
import { ParentsProfileService } from './parents-profile.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('ParentsProfileController', () => {
  let controller: ParentsProfileController;

  const profile = {
    getStudentClassInfo: jest.fn(),
    getSchoolPrincipal: jest.fn(),
  };
  const req = {
    user: { tenant_id: 't-1', sub: 'u-1' },
  } as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ParentsProfileController],
      providers: [{ provide: ParentsProfileService, useValue: profile }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(ParentsProfileController);
  });

  afterEach(() => jest.clearAllMocks());

  it('class-info forwards the caller tenant + studentId', async () => {
    profile.getStudentClassInfo.mockResolvedValue({ className: '5A' });
    const res = await controller.getStudentClassInfo('stu-1', req);
    expect(res).toEqual({ className: '5A' });
    expect(profile.getStudentClassInfo).toHaveBeenCalledWith('t-1', 'stu-1');
  });

  it('principal forwards the caller tenant + organizationId', async () => {
    profile.getSchoolPrincipal.mockResolvedValue({ id: 'p-1', name: 'Head' });
    const res = await controller.getSchoolPrincipal('org-1', req);
    expect(res).toEqual({ id: 'p-1', name: 'Head' });
    expect(profile.getSchoolPrincipal).toHaveBeenCalledWith('t-1', 'org-1');
  });

  it('tolerates a missing tenant (empty-string fallback)', async () => {
    profile.getStudentClassInfo.mockResolvedValue(null);
    await controller.getStudentClassInfo('stu-1', {
      user: {},
    } as AuthenticatedRequest);
    expect(profile.getStudentClassInfo).toHaveBeenCalledWith('', 'stu-1');
  });
});
