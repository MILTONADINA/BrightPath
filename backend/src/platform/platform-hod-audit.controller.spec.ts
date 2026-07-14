import { Test, TestingModule } from '@nestjs/testing';
import { PlatformHodAuditController } from './platform-hod-audit.controller';
import { PlatformHodAuditService } from './platform-hod-audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('PlatformHodAuditController', () => {
  let controller: PlatformHodAuditController;
  const service = {
    isPlatformAdmin: jest.fn().mockResolvedValue({ isPlatformAdmin: true }),
    departments: jest.fn().mockResolvedValue([]),
    orphanedHods: jest.fn().mockResolvedValue([]),
    assignHod: jest.fn().mockResolvedValue({ success: true }),
  };
  const req = { user: { sub: 'user-1' } } as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PlatformHodAuditController],
      providers: [{ provide: PlatformHodAuditService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(PlatformHodAuditController);
  });

  afterEach(() => jest.clearAllMocks());

  it('checkAdmin delegates with the caller sub (ignores the param)', async () => {
    const out = await controller.checkAdmin('other-user', req);
    expect(service.isPlatformAdmin).toHaveBeenCalledWith('user-1');
    expect(out).toEqual({ isPlatformAdmin: true });
  });

  it('departments delegates with the caller sub', async () => {
    await controller.departments(req);
    expect(service.departments).toHaveBeenCalledWith('user-1');
  });

  it('orphanedHods delegates with the caller sub', async () => {
    await controller.orphanedHods(req);
    expect(service.orphanedHods).toHaveBeenCalledWith('user-1');
  });

  it('assignHod delegates with the caller sub + dto', async () => {
    const dto = { hodId: 'hod-1', departmentId: 'dept-1' };
    const out = await controller.assignHod(dto, req);
    expect(service.assignHod).toHaveBeenCalledWith('user-1', dto);
    expect(out).toEqual({ success: true });
  });
});
