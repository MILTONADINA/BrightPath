import { Test, TestingModule } from '@nestjs/testing';
import { AssignmentSubmissionsController } from './assignment-submissions.controller';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('AssignmentSubmissionsController', () => {
  let controller: AssignmentSubmissionsController;

  const service = {
    create: jest.fn(),
    saveDraft: jest.fn(),
    grade: jest.fn(),
    returnToStudent: jest.fn(),
    listForAssignment: jest.fn(),
    getStudentSubmission: jest.fn(),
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

  it('submit delegates with the JWT tenant + student, never the body', async () => {
    service.create.mockResolvedValue({ id: 'sub-1', status: 'submitted' });
    const result = await controller.submit(
      'asg-1',
      { text_content: 'My answer', submission_notes: 'note' },
      req,
    );
    expect(service.create).toHaveBeenCalledWith(
      'asg-1',
      't1',
      { text_content: 'My answer', submission_notes: 'note' },
      'u1',
    );
    expect(result).toEqual({ id: 'sub-1', status: 'submitted' });
  });

  it('submit falls back to empty tenant/undefined user when req.user absent', async () => {
    service.create.mockResolvedValue({ id: 'sub-1' });
    await controller.submit('asg-1', {}, {} as AuthenticatedRequest);
    expect(service.create).toHaveBeenCalledWith('asg-1', '', {}, undefined);
  });

  it('saveDraft delegates with the JWT tenant + student, never the body', async () => {
    service.saveDraft.mockResolvedValue({ id: 'sub-1', status: 'draft' });
    const result = await controller.saveDraft(
      'asg-1',
      { text_content: 'Draft body', submission_notes: 'WIP' },
      req,
    );
    expect(service.saveDraft).toHaveBeenCalledWith(
      'asg-1',
      't1',
      { text_content: 'Draft body', submission_notes: 'WIP' },
      'u1',
    );
    expect(result).toEqual({ id: 'sub-1', status: 'draft' });
  });

  it('saveDraft falls back to empty tenant/undefined user when req.user absent', async () => {
    service.saveDraft.mockResolvedValue({ id: 'sub-1', status: 'draft' });
    await controller.saveDraft('asg-1', {}, {} as AuthenticatedRequest);
    expect(service.saveDraft).toHaveBeenCalledWith('asg-1', '', {}, undefined);
  });

  it('listForAssignment delegates with the JWT tenant, user and roles', async () => {
    service.listForAssignment.mockResolvedValue([{ id: 'sub-1' }]);
    const result = await controller.listForAssignment('asg-1', req);
    expect(service.listForAssignment).toHaveBeenCalledWith(
      'asg-1',
      't1',
      'u1',
      ['teacher'],
    );
    expect(result).toEqual([{ id: 'sub-1' }]);
  });

  it('listForAssignment falls back to empty tenant/roles when req.user absent', async () => {
    service.listForAssignment.mockResolvedValue([]);
    await controller.listForAssignment('asg-1', {} as AuthenticatedRequest);
    expect(service.listForAssignment).toHaveBeenCalledWith(
      'asg-1',
      '',
      undefined,
      [],
    );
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

  it('getStudentSubmission delegates with the JWT tenant + student only', async () => {
    service.getStudentSubmission.mockResolvedValue({
      id: 'sub-1',
      status: 'draft',
    });
    const result = await controller.getStudentSubmission('asg-1', req);
    // The URL :studentId is intentionally not forwarded — ownership is JWT-derived.
    expect(service.getStudentSubmission).toHaveBeenCalledWith(
      'asg-1',
      't1',
      'u1',
    );
    expect(result).toEqual({ id: 'sub-1', status: 'draft' });
  });

  it('getStudentSubmission falls back to empty tenant/undefined user when req.user absent', async () => {
    service.getStudentSubmission.mockResolvedValue(null);
    await controller.getStudentSubmission('asg-1', {} as AuthenticatedRequest);
    expect(service.getStudentSubmission).toHaveBeenCalledWith(
      'asg-1',
      '',
      undefined,
    );
  });
});
