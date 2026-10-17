import { Test, TestingModule } from '@nestjs/testing';
import { ImportIdempotencyController } from './import-idempotency.controller';
import { ImportIdempotencyService } from './import-idempotency.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';

describe('ImportIdempotencyController', () => {
  let controller: ImportIdempotencyController;
  const service = { checkStaff: jest.fn(), checkStudent: jest.fn() };
  const organizationScope = {
    tenantWide: false,
    organizationIds: ['school-a'],
  } as const;
  const req = {
    user: { sub: 'u1' },
    roleRows: [
      { role: 'registrar', organization_id: 'school-a' },
      { role: 'parent', organization_id: 'school-b' },
    ],
    authorizedRoleRows: [{ role: 'registrar', organization_id: 'school-a' }],
    organizationScope,
  } as RoleScopedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ImportIdempotencyController],
      providers: [{ provide: ImportIdempotencyService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ImportIdempotencyController);
  });

  afterEach(() => jest.clearAllMocks());

  it('checkStaff delegates with sub + email + employeeNumber', () => {
    service.checkStaff.mockResolvedValue({ exists: true, id: 's1' });
    void controller.checkStaff({ email: 'a@b.c', employeeNumber: 'E1' }, req);
    expect(service.checkStaff).toHaveBeenCalledWith(
      'u1',
      'a@b.c',
      'E1',
      organizationScope,
    );
  });

  it('checkStudent delegates with sub + admissionNumber', () => {
    service.checkStudent.mockResolvedValue({ exists: false });
    void controller.checkStudent({ admissionNumber: 'ADM1' }, req);
    expect(service.checkStudent).toHaveBeenCalledWith(
      'u1',
      'ADM1',
      organizationScope,
    );
  });
});
