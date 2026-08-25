import { Test, TestingModule } from '@nestjs/testing';
import { ImportDedupController } from './import-dedup.controller';
import { ImportDedupService } from './import-dedup.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';

describe('ImportDedupController', () => {
  let controller: ImportDedupController;
  const service = {
    dedupStaff: jest.fn(),
    dedupStudent: jest.fn(),
    dedupGuardian: jest.fn(),
  };
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  } as const;
  const req = {
    user: { sub: 'u1' },
    roleRows: [
      { role: 'admin', organization_id: 'school-a' },
      { role: 'student', organization_id: 'school-b' },
    ],
    authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
    organizationScope,
  } as RoleScopedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ImportDedupController],
      providers: [{ provide: ImportDedupService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ImportDedupController);
  });

  afterEach(() => jest.clearAllMocks());

  it('passes only the capability-paired route scope for staff dedup', () => {
    const dto = { email: 'a@b.c' };
    void controller.dedupStaff(dto, req);
    expect(service.dedupStaff).toHaveBeenCalledWith(
      'u1',
      dto,
      organizationScope,
    );
  });

  it('dedupStudent delegates with sub + dto', () => {
    const dto = { admissionNumber: 'ADM1' };
    void controller.dedupStudent(dto, req);
    expect(service.dedupStudent).toHaveBeenCalledWith(
      'u1',
      dto,
      organizationScope,
    );
  });

  it('dedupGuardian delegates with sub + dto', () => {
    const dto = { email: 'g@b.c' };
    void controller.dedupGuardian(dto, req);
    expect(service.dedupGuardian).toHaveBeenCalledWith(
      'u1',
      dto,
      organizationScope,
    );
  });
});
