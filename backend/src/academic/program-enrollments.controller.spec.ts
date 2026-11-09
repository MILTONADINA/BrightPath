import { Test, TestingModule } from '@nestjs/testing';
import { ProgramEnrollmentsController } from './program-enrollments.controller';
import { ProgramEnrollmentsService } from './program-enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('ProgramEnrollmentsController', () => {
  let controller: ProgramEnrollmentsController;

  const mockService = { findAll: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProgramEnrollmentsController],
      providers: [
        { provide: ProgramEnrollmentsService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(ProgramEnrollmentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('findAll delegates to the service with the JWT sub (never a body/param tenant)', async () => {
    const rows = [{ id: 'pe-1', registration_number: 'REG-1' }];
    mockService.findAll.mockResolvedValue(rows);
    const req = { user: { sub: 'user-1' } } as unknown as AuthenticatedRequest;

    const result = await controller.findAll(req, {});

    expect(mockService.findAll).toHaveBeenCalledWith('user-1', {});
    expect(result).toBe(rows);
  });
});
