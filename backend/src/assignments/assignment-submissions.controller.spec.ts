import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('AssignmentSubmissionsController', () => {
  let controller: AssignmentSubmissionsController;

  const service = {
    grade: jest.fn(),
    returnToStudent: jest.fn(),
  };

  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    userRoles: ['teacher'],
  } as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssignmentSubmissionsController],
      providers: [{ provide: AssignmentSubmissionsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AssignmentSubmissionsController);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('grade delegates with tenant, dto, user and roles', async () => {
    service.grade.mockResolvedValue({ id: 'sub-1', status: 'graded' });
    const result = await controller.grade('sub-1', { score: 90 }, req);
    expect(service.grade).toHaveBeenCalledWith(
      'sub-1',
      't1',
      { score: 90 },
      'u1',
      ['teacher'],
    );
    expect(result).toEqual({ id: 'sub-1', status: 'graded' });
  });

  it('returnSubmission delegates with tenant, dto, user and roles', async () => {
    service.returnToStudent.mockResolvedValue({
      id: 'sub-1',
      status: 'returned',
    });
    const result = await controller.returnSubmission(
      'sub-1',
      { feedback: 'Redo' },
      req,
    );
    expect(service.returnToStudent).toHaveBeenCalledWith(
      'sub-1',
      't1',
      { feedback: 'Redo' },
      'u1',
      ['teacher'],
    );
    expect(result.status).toBe('returned');
  });

  it('falls back to empty tenant/roles when req.user is absent', async () => {
    service.grade.mockResolvedValue({ id: 'sub-1' });
    await controller.grade('sub-1', { score: 1 }, {} as AuthenticatedRequest);
    expect(service.grade).toHaveBeenCalledWith(
      'sub-1',
      '',
      { score: 1 },
      undefined,
      [],
    );
  });
});
