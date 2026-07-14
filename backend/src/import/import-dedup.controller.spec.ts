import { Test, TestingModule } from '@nestjs/testing';
import { ImportDedupController } from './import-dedup.controller';
import { ImportDedupService } from './import-dedup.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('ImportDedupController', () => {
  let controller: ImportDedupController;
  const service = {
    dedupStaff: jest.fn(),
    dedupStudent: jest.fn(),
    dedupGuardian: jest.fn(),
  };
  const req = { user: { sub: 'u1' } } as AuthenticatedRequest;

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

  it('dedupStaff delegates with sub + dto', () => {
    const dto = { email: 'a@b.c' };
    void controller.dedupStaff(dto, req);
    expect(service.dedupStaff).toHaveBeenCalledWith('u1', dto);
  });

  it('dedupStudent delegates with sub + dto', () => {
    const dto = { admissionNumber: 'ADM1' };
    void controller.dedupStudent(dto, req);
    expect(service.dedupStudent).toHaveBeenCalledWith('u1', dto);
  });

  it('dedupGuardian delegates with sub + dto', () => {
    const dto = { email: 'g@b.c' };
    void controller.dedupGuardian(dto, req);
    expect(service.dedupGuardian).toHaveBeenCalledWith('u1', dto);
  });
});
